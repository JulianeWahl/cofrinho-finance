package com.cofrinhofinance.category;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import com.cofrinhofinance.common.BusinessException;
import com.cofrinhofinance.common.ConflictException;
import com.cofrinhofinance.common.NotFoundException;
import com.cofrinhofinance.common.Tipo;

@Service
public class CategoryService {

    private final CategoryRepository categories;

    public CategoryService(CategoryRepository categories) {
        this.categories = categories;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> list(Long ownerId, Tipo tipo) {
        List<Category> result = tipo == null
                ? categories.findByOwnerIdOrderByTipoAscNomeAsc(ownerId)
                : categories.findByOwnerIdAndTipoOrderByNomeAsc(ownerId, tipo);
        return result.stream().map(CategoryResponse::of).toList();
    }

    /** Grupos (por tipo e nome) com as subcategorias de cada um. */
    @Transactional(readOnly = true)
    public List<CategoryTreeNode> tree(Long ownerId, Tipo tipo) {
        List<Category> all = tipo == null
                ? categories.findByOwnerIdOrderByTipoAscNomeAsc(ownerId)
                : categories.findByOwnerIdAndTipoOrderByNomeAsc(ownerId, tipo);
        Map<Long, List<Category>> filhos = all.stream().filter(c -> c.getParent() != null)
                .collect(Collectors.groupingBy(c -> c.getParent().getId()));
        return all.stream().filter(c -> c.getParent() == null)
                .sorted(Comparator.comparing(Category::getTipo).thenComparing(Category::getNome,
                        String.CASE_INSENSITIVE_ORDER))
                .map(g -> CategoryTreeNode.of(g, filhos.getOrDefault(g.getId(), List.of()).stream()
                        .sorted(Comparator.comparing(Category::getNome, String.CASE_INSENSITIVE_ORDER))
                        .map(CategoryResponse::of).toList()))
                .toList();
    }

    /** Cria um grupo (usado pelo bot). O nome é único entre os grupos do mesmo tipo. */
    @Transactional
    public CategoryResponse create(Long ownerId, String nome, Tipo tipo) {
        return create(ownerId, new CategoryRequest(nome, tipo, null, null, null));
    }

    /**
     * Cria grupo ou subcategoria. Subcategoria herda o tipo do grupo; grupo exige tipo.
     * Pelo bot, o nome também não pode repetir o de nenhuma categoria do tipo
     * (para "/gasto 10 mercado" não ficar ambíguo).
     */
    @Transactional
    public CategoryResponse create(Long ownerId, CategoryRequest req) {
        String n = cleanName(req.nome());
        Category parent = null;
        Tipo tipo = req.tipo();
        if (req.parentId() != null) {
            parent = require(ownerId, req.parentId());
            if (parent.getParent() != null) {
                throw new BusinessException("\"" + parent.getNome() + "\" já é uma subcategoria; "
                        + "as categorias têm no máximo dois níveis.");
            }
            if (tipo != null && tipo != parent.getTipo()) {
                throw new BusinessException("O grupo \"" + parent.getNome() + "\" é de " + parent.getTipo() + ".");
            }
            tipo = parent.getTipo();
        } else if (tipo == null) {
            throw new BusinessException("Informe o tipo (DESPESA ou RECEITA) ou o grupo (parentId).");
        }
        if (parent == null) {
            categories.findFirstByOwnerIdAndNomeIgnoreCaseAndTipoOrderByIdAsc(ownerId, n, tipo).ifPresent(c -> {
                throw new ConflictException("A categoria \"" + c.getNome() + "\" já existe.");
            });
        } else if (categories.existsNoMesmoNivel(ownerId, n, tipo, parent.getId(), null)) {
            throw new ConflictException("A categoria \"" + n + "\" já existe em " + parent.getNome() + ".");
        }
        return CategoryResponse.of(categories.save(new Category(ownerId, n, tipo, parent, cleanIcon(req.icone()), cleanCor(req.cor()))));
    }

    /** Renomeia e/ou troca o ícone e a cor (campos null ficam como estão; "" volta ao padrão). */
    @Transactional
    public CategoryResponse update(Long ownerId, Long id, String nome, String icone, String cor) {
        Category c = require(ownerId, id);
        if (nome != null) {
            String n = cleanName(nome);
            if (categories.existsNoMesmoNivel(ownerId, n, c.getTipo(), c.getParent() == null ? null : c.getParent().getId(), id)) {
                throw new ConflictException("A categoria \"" + n + "\" já existe.");
            }
            c.renomear(n);
        }
        if (icone != null) {
            c.setIcone(cleanIcon(icone));
        }
        if (cor != null) {
            c.setCor(cleanCor(cor));
        }
        return CategoryResponse.of(c);
    }

    /** Só exclui categoria sem uso (sem transações, assinaturas nem subcategorias). */
    @Transactional
    public void delete(Long ownerId, Long id) {
        Category c = require(ownerId, id);
        if (categories.existsByParentId(id)) {
            throw new ConflictException("\"" + c.getNome() + "\" tem subcategorias. Exclua ou mova as subcategorias antes.");
        }
        if (categories.usadaEmTransacoes(id) || categories.usadaEmAssinaturas(id)) {
            throw new ConflictException("\"" + c.getNome() + "\" está em uso por transações ou assinaturas.");
        }
        categories.delete(c);
    }

    /** A categoria e, se ela for um grupo, as subcategorias (para filtros). */
    @Transactional(readOnly = true)
    public List<Long> idsComSubcategorias(Long ownerId, Long categoryId) {
        Category c = require(ownerId, categoryId);
        if (c.getParent() != null) {
            return List.of(c.getId());
        }
        return Stream.concat(Stream.of(c.getId()),
                categories.findByParentId(c.getId()).stream().map(Category::getId)).toList();
    }

    @Transactional(readOnly = true)
    public Category require(Long ownerId, Long categoryId) {
        return categories.findByIdAndOwnerId(categoryId, ownerId)
                .orElseThrow(() -> new NotFoundException("Categoria " + categoryId + " não encontrada."));
    }

    /**
     * Dá ao usuário novo as categorias padrão (cópia do modelo). Não faz nada se ele
     * já tiver categorias, então pode ser chamado de novo sem duplicar.
     */
    @Transactional
    public void criarPadrao(Long ownerId) {
        if (categories.existsByOwnerId(ownerId)) {
            return;
        }
        Map<Long, Category> copias = new HashMap<>();
        for (Category m : categories.modelo()) {
            Category parent = m.getParent() == null ? null : copias.get(m.getParent().getId());
            copias.put(m.getId(), categories.save(new Category(ownerId, m.getNome(), m.getTipo(), parent, m.getIcone(), m.getCor())));
        }
    }

    private static String cleanName(String nome) {
        String n = nome == null ? "" : nome.strip().replaceAll("\\s+", " ");
        if (n.isEmpty()) {
            throw new BusinessException("Informe o nome da categoria.");
        }
        if (n.length() > 60) {
            throw new BusinessException("Nome da categoria muito longo (máximo 60 caracteres).");
        }
        return n;
    }

    private static String cleanIcon(String icone) {
        if (!StringUtils.hasText(icone)) {
            return null;
        }
        String i = icone.strip();
        if (!IconeCatalogo.existe(i)) {
            throw new BusinessException("Ícone desconhecido. Escolha um da lista.");
        }
        return i;
    }

    private static String cleanCor(String cor) {
        if (!StringUtils.hasText(cor)) {
            return null;
        }
        String c = cor.strip();
        if (!IconeCatalogo.CORES.contains(c)) {
            throw new BusinessException("Cor desconhecida. Escolha uma da lista.");
        }
        return c;
    }
}
