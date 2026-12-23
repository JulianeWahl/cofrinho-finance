package com.cofrinhofinance;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.category.CategoryService;
import com.cofrinhofinance.owner.Owner;
import com.cofrinhofinance.owner.OwnerRepository;
import com.jayway.jsonpath.JsonPath;

/** Helper de testes: MockMvc já autenticado via login real. */
public final class TestAuth {

    public static final String ADMIN_EMAIL = "admin@teste.local";
    public static final String ADMIN_PASSWORD = "senha-de-teste";

    private TestAuth() {
    }

    /** Id do usuário de teste (o dono das categorias que os testes usam). */
    public static long adminId(ApplicationContext context) {
        return context.getBean(OwnerRepository.class).findByEmail(ADMIN_EMAIL).orElseThrow().getId();
    }

    /** MockMvc que envia o JWT do usuário de teste em todas as requisições. */
    public static MockMvc authenticatedMvc(WebApplicationContext context) throws Exception {
        return authenticatedMvc(context, ADMIN_EMAIL, ADMIN_PASSWORD);
    }

    /** Cria outro usuário (com as categorias padrão, como um cadastro novo) e devolve o MockMvc logado nele. */
    public static MockMvc novoUsuario(WebApplicationContext context, String email) throws Exception {
        String senha = "senha-do-" + email;
        Owner novo = new Owner("Usuário " + email, email, context.getBean(PasswordEncoder.class).encode(senha));
        novo.confirmarEmail(java.time.Instant.now());
        Owner o = context.getBean(OwnerRepository.class).save(novo);
        context.getBean(CategoryService.class).criarPadrao(o.getId());
        return authenticatedMvc(context, email, senha);
    }

    private static MockMvc authenticatedMvc(WebApplicationContext context, String email, String senha) throws Exception {
        MockMvc anon = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String body = anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\": \"%s\", \"senha\": \"%s\"}".formatted(email, senha)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.token");
        return MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .defaultRequest(get("/").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .build();
    }
}
