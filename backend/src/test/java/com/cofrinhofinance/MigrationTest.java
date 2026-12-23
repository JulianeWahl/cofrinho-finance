package com.cofrinhofinance;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Migrações Flyway direto no Postgres (sem Spring), em dois cenários:
 * banco novo e banco "legado" criado pelo antigo creation.sql, com dados.
 */
class MigrationTest {

    static final PostgreSQLContainer PG = new PostgreSQLContainer(TestcontainersConfig.POSTGRES);

    @BeforeAll
    static void start() {
        PG.start();
    }

    @AfterAll
    static void stop() {
        PG.stop();
    }

    // ------------------------------------------------------------------ cenários

    @Test
    void bancoLegadoComDadosEhReconhecidoEMigradoSemPerderNada() throws Exception {
        String db = novoBanco();
        // Como o container do Postgres fazia antes: creation.sql (= V1) sem Flyway.
        exec(db, recurso("db/migration/V1__schema_inicial.sql"));
        exec(db, """
                INSERT INTO owner (nome, email, senha_hash) VALUES ('J', 'j@x.com', 'h');
                INSERT INTO account (owner_id, nome, moeda) VALUES (1, 'Nubank', 'BRL');
                -- categoria criada pelo usuário com o nome de um grupo novo: não pode duplicar
                INSERT INTO category (nome, tipo) VALUES ('compras', 'DESPESA');
                INSERT INTO transactions (account_id, category_id, tipo, valor, data)
                SELECT 1, id, 'DESPESA', 42.00, DATE '2026-11-10' FROM category WHERE nome = 'Mercado';
                INSERT INTO recurring_payment (account_id, category_id, descricao, valor, dia_do_mes)
                SELECT 1, id, 'Streaming', 39.90, 31 FROM category WHERE nome = 'Assinaturas';
                """);

        var result = flyway(db).migrate();

        // Baseline na V1 e todas as seguintes aplicadas.
        List<String> historico = query(db, "SELECT version || ':' || type FROM flyway_schema_history ORDER BY installed_rank");
        assertThat(historico.getFirst()).isEqualTo("1:BASELINE");
        assertThat(historico.subList(1, historico.size())).allMatch(h -> h.endsWith(":SQL")).contains("2:SQL");
        assertThat(result.migrationsExecuted).isEqualTo(historico.size() - 1);

        // Dados intactos, e o Mercado agora é subcategoria de Alimentação.
        assertThat(query(db, """
                SELECT c.nome || '>' || g.nome || ' ' || t.valor || ' ' || t.origem || ' ' || t.oculta
                FROM transactions t JOIN category c ON c.id = t.category_id JOIN category g ON g.id = c.parent_id
                """)).containsExactly("Mercado>Alimentação 42.00 MANUAL false");
        assertThat(query(db, "SELECT tipo FROM account")).containsExactly("CORRENTE");
        assertThat(query(db, "SELECT count(*)::text FROM category WHERE LOWER(nome) = 'compras' AND owner_id = 1")).containsExactly("1");
        // V6: o emoji vira a chave do ícone, e o emoji de antes fica guardado
        assertThat(query(db, "SELECT icone || ' ' || icone_antigo FROM category WHERE nome = 'Mercado' AND owner_id = 1"))
                .containsExactly("carrinho 🛒");
        assertThat(query(db, "SELECT icone FROM category WHERE nome = 'Restaurante' AND owner_id = 1")).containsExactly("prato");
        // V7: tudo do único usuário, e o modelo das categorias padrão existe à parte
        assertThat(query(db, "SELECT count(*)::text FROM category WHERE owner_id IS NULL")).containsExactly("17");
        assertThat(query(db, "SELECT DISTINCT owner_id::text FROM transactions")).containsExactly("1");
        assertThat(query(db, "SELECT DISTINCT owner_id::text FROM recurring_payment")).containsExactly("1");
        // V8: o usuário que já existia vira admin (V17: papel ADMIN), com o e-mail dado como confirmado
        assertThat(query(db, "SELECT papel || ' ' || (email_confirmado_em IS NOT NULL) FROM owner")).containsExactly("ADMIN true");

        // Próxima cobrança calculada a partir do dia âncora.
        LocalDate proxima = LocalDate.parse(query(db, "SELECT proxima_cobranca::text FROM recurring_payment").getFirst());
        assertThat(proxima).isAfterOrEqualTo(LocalDate.now().minusDays(1));
        assertThat(proxima).isBefore(LocalDate.now().plusMonths(2));
        assertThat(proxima.getDayOfMonth()).isEqualTo(Math.min(31, proxima.lengthOfMonth()));
    }

    @Test
    void bancoNovoRecebeTodasAsMigracoes() throws Exception {
        String db = novoBanco();

        assertThat(flyway(db).migrate().migrationsExecuted).isEqualTo(flyway(db).info().all().length);
        assertThat(query(db, """
                SELECT g.nome || ':' || string_agg(c.nome, ',' ORDER BY c.nome)
                FROM category c JOIN category g ON g.id = c.parent_id
                GROUP BY g.nome ORDER BY g.nome
                """)).containsExactly("Alimentação:Mercado,Restaurante", "Casa:Contas,Moradia");
        // sem usuários ainda: as categorias semeadas são o modelo (sem dono)
        assertThat(query(db, "SELECT count(*)::text || ' ' || count(owner_id)::text FROM category")).containsExactly("17 0");
        assertThat(query(db, "SELECT count(*)::text FROM category WHERE icone IS NULL")).containsExactly("0");
        // toda categoria semeada ganha um ícone conhecido (nenhuma cai na etiqueta)
        assertThat(query(db, "SELECT count(*)::text FROM category WHERE icone = 'etiqueta'")).containsExactly("0");
    }

    @Test
    void emojiForaDaListaViraEtiquetaEGuardaOOriginal() throws Exception {
        String db = novoBanco();
        flyway(db, "5").migrate();
        exec(db, """
                INSERT INTO category (nome, tipo, icone) VALUES ('Dança', 'DESPESA', '💃');
                INSERT INTO category (nome, tipo, icone) VALUES ('Viagem', 'DESPESA', '✈');
                """);
        flyway(db).migrate();
        assertThat(query(db, "SELECT nome || ' ' || icone || ' ' || icone_antigo FROM category WHERE nome IN ('Dança', 'Viagem') ORDER BY nome"))
                .containsExactly("Dança etiqueta 💃", "Viagem aviao ✈");
    }

    @Test
    void constraintsDoModeloNovo() throws Exception {
        String db = novoBanco();
        flyway(db).migrate();
        exec(db, """
                INSERT INTO owner (nome, email, senha_hash) VALUES ('J', 'j@x.com', 'h');
                INSERT INTO category (owner_id, nome, tipo) VALUES (1, 'Mercado', 'DESPESA');
                INSERT INTO category (owner_id, nome, tipo) VALUES (1, 'Casa', 'DESPESA');
                INSERT INTO account (owner_id, nome, moeda) VALUES (1, 'Conta', 'BRL');
                INSERT INTO account (owner_id, nome, moeda, tipo, limite, dia_fechamento, dia_vencimento)
                VALUES (1, 'Cartão', 'BRL', 'CARTAO', 2000, 20, 28);
                INSERT INTO installment_plan (owner_id, account_id, descricao, valor_total, total_parcelas, data_compra)
                VALUES (1, 2, 'TV', 300, 3, DATE '2026-12-01');
                """);
        String mercado = "(SELECT id FROM category WHERE owner_id = 1 AND nome = 'Mercado')";

        // Cartão sem limite / conta comum com dados de cartão.
        assertRecusa(db, "INSERT INTO account (owner_id, nome, moeda, tipo) VALUES (1, 'C2', 'BRL', 'CARTAO')");
        assertRecusa(db, "INSERT INTO account (owner_id, nome, moeda, limite) VALUES (1, 'C3', 'BRL', 100)");
        assertRecusa(db, "INSERT INTO account (owner_id, nome, moeda, tipo, limite, dia_fechamento, dia_vencimento)"
                + " VALUES (1, 'C4', 'BRL', 'CARTAO', 100, 32, 5)");

        // Sem categoria só se for transferência.
        assertRecusa(db, "INSERT INTO transactions (owner_id, account_id, tipo, valor) VALUES (1, 1, 'DESPESA', 10)");
        exec(db, "INSERT INTO transactions (owner_id, account_id, tipo, valor, transfer_id) VALUES (1, 1, 'DESPESA', 10, '"
                + UUID.randomUUID() + "')");

        // Parcela: número e plano andam juntos, e não se repetem.
        assertRecusa(db, "INSERT INTO transactions (owner_id, account_id, category_id, tipo, valor, parcela_numero)"
                + " VALUES (1, 2, " + mercado + ", 'DESPESA', 100, 1)");
        exec(db, "INSERT INTO transactions (owner_id, account_id, category_id, tipo, valor, installment_plan_id, parcela_numero)"
                + " VALUES (1, 2, " + mercado + ", 'DESPESA', 100, 1, 1)");
        assertRecusa(db, "INSERT INTO transactions (owner_id, account_id, category_id, tipo, valor, installment_plan_id, parcela_numero)"
                + " VALUES (1, 2, " + mercado + ", 'DESPESA', 100, 1, 1)");

        // Mesmo id externo na mesma conta = importação duplicada.
        exec(db, "INSERT INTO transactions (owner_id, account_id, category_id, tipo, valor, origem, id_externo)"
                + " VALUES (1, 1, " + mercado + ", 'DESPESA', 5, 'OFX', 'FITID-1')");
        assertRecusa(db, "INSERT INTO transactions (owner_id, account_id, category_id, tipo, valor, origem, id_externo)"
                + " VALUES (1, 1, " + mercado + ", 'DESPESA', 5, 'OFX', 'FITID-1')");
        assertRecusa(db, "INSERT INTO transactions (owner_id, account_id, category_id, tipo, valor, origem)"
                + " VALUES (1, 1, " + mercado + ", 'DESPESA', 5, 'BANCO')");

        // Subcategoria com o mesmo nome em grupos diferentes é permitida; no mesmo grupo, não.
        exec(db, "INSERT INTO category (owner_id, nome, tipo, parent_id)"
                + " SELECT 1, 'Outros', 'DESPESA', id FROM category WHERE owner_id = 1 AND nome = 'Casa'");
        assertRecusa(db, "INSERT INTO category (owner_id, nome, tipo, parent_id)"
                + " SELECT 1, 'outros', 'DESPESA', id FROM category WHERE owner_id = 1 AND nome = 'Casa'");
    }

    @Test
    void oBancoNaoDeixaMisturarDadosDeDoisUsuarios() throws Exception {
        String db = novoBanco();
        flyway(db).migrate();
        exec(db, """
                INSERT INTO owner (nome, email, senha_hash) VALUES ('A', 'a@x.com', 'h'), ('B', 'b@x.com', 'h');
                INSERT INTO category (owner_id, nome, tipo) VALUES (1, 'Mercado', 'DESPESA'), (2, 'Mercado', 'DESPESA');
                INSERT INTO account (owner_id, nome, moeda) VALUES (1, 'Conta A', 'BRL'), (2, 'Conta B', 'BRL');
                """);
        String deA = "(SELECT id FROM category WHERE owner_id = 1)";
        String deB = "(SELECT id FROM category WHERE owner_id = 2)";
        // mesmo nome de categoria em usuários diferentes: pode
        assertThat(query(db, "SELECT count(*)::text FROM category WHERE owner_id IS NOT NULL AND nome = 'Mercado'")).containsExactly("2");

        // B não lança na conta de A, não usa a categoria de A, nem cria subcategoria no grupo de A
        assertRecusa(db, "INSERT INTO transactions (owner_id, account_id, category_id, tipo, valor) VALUES (2, 1, " + deB + ", 'DESPESA', 10)");
        assertRecusa(db, "INSERT INTO transactions (owner_id, account_id, category_id, tipo, valor) VALUES (2, 2, " + deA + ", 'DESPESA', 10)");
        assertRecusa(db, "INSERT INTO recurring_payment (owner_id, account_id, category_id, descricao, valor, dia_do_mes, proxima_cobranca)"
                + " VALUES (2, 2, " + deA + ", 'X', 10, 5, DATE '2026-12-05')");
        assertRecusa(db, "INSERT INTO category (owner_id, nome, tipo, parent_id) VALUES (2, 'Feira', 'DESPESA', " + deA + ")");
        assertRecusa(db, "INSERT INTO installment_plan (owner_id, account_id, descricao, valor_total, total_parcelas, data_compra)"
                + " VALUES (2, 1, 'TV', 300, 3, DATE '2026-12-01')");
        exec(db, "INSERT INTO transactions (owner_id, account_id, category_id, tipo, valor) VALUES (2, 2, " + deB + ", 'DESPESA', 10)");
    }

    @Test
    void doisUsuariosAntesDaV7GanhamCategoriasProprias() throws Exception {
        String db = novoBanco();
        flyway(db, "6").migrate();
        exec(db, """
                INSERT INTO owner (nome, email, senha_hash) VALUES ('A', 'a@x.com', 'h'), ('B', 'b@x.com', 'h');
                INSERT INTO account (owner_id, nome, moeda) VALUES (1, 'Conta A', 'BRL'), (2, 'Conta B', 'BRL');
                INSERT INTO transactions (account_id, category_id, tipo, valor)
                SELECT a.id, c.id, 'DESPESA', 10 FROM account a, category c WHERE c.nome = 'Mercado';
                INSERT INTO recurring_payment (account_id, category_id, descricao, valor, dia_do_mes, proxima_cobranca)
                SELECT 2, id, 'Streaming', 39.90, 5, DATE '2026-12-05' FROM category WHERE nome = 'Assinaturas';
                """);
        flyway(db).migrate();

        // cada um com as suas 17 categorias (a mesma árvore), mais o modelo
        assertThat(query(db, "SELECT COALESCE(owner_id::text, 'modelo') || ':' || count(*) FROM category"
                + " GROUP BY owner_id ORDER BY owner_id NULLS LAST")).containsExactly("1:17", "2:17", "modelo:17");
        assertThat(query(db, """
                SELECT COALESCE(c.owner_id::text, 'modelo') || ' ' || c.nome || '>' || g.nome
                FROM category c JOIN category g ON g.id = c.parent_id
                WHERE c.nome = 'Mercado' ORDER BY c.owner_id NULLS LAST
                """)).containsExactly("1 Mercado>Alimentação", "2 Mercado>Alimentação", "modelo Mercado>Alimentação");
        // os lançamentos e a assinatura de B apontam para as categorias de B
        assertThat(query(db, """
                SELECT a.nome || ' ' || t.owner_id || ' ' || c.owner_id FROM transactions t
                JOIN account a ON a.id = t.account_id JOIN category c ON c.id = t.category_id ORDER BY a.nome
                """)).containsExactly("Conta A 1 1", "Conta B 2 2");
        assertThat(query(db, "SELECT r.owner_id || ' ' || c.owner_id || ' ' || c.nome"
                + " FROM recurring_payment r JOIN category c ON c.id = r.category_id")).containsExactly("2 2 Assinaturas");
        // V8: só o primeiro vira admin (V17: papel ADMIN); os dois continuam entrando (e-mail confirmado)
        assertThat(query(db, "SELECT email || ' ' || papel || ' ' || (email_confirmado_em IS NOT NULL) FROM owner ORDER BY id"))
                .containsExactly("a@x.com ADMIN true", "b@x.com USER true");
    }

    @Test
    void v19DaUmGatinhoAsContasQueJaExistemSemOAvatarESemRepetir() throws Exception {
        String db = novoBanco();
        flyway(db, "18").migrate();
        // A com avatar 3 e 11 contas (mais que os 9 gatinhos livres); B com avatar 7 e 2 contas
        exec(db, """
                INSERT INTO owner (nome, email, senha_hash, avatar) VALUES ('A', 'a@x.com', 'h', 3), ('B', 'b@x.com', 'h', 7);
                INSERT INTO account (owner_id, nome, moeda) SELECT 1, 'A' || n, 'BRL' FROM generate_series(1, 11) AS n;
                INSERT INTO account (owner_id, nome, moeda) VALUES (2, 'B1', 'EUR'), (2, 'B2', 'USD');
                """);
        flyway(db).migrate();

        // ninguém ficou sem gatinho, todos de 1 a 10, nunca o do avatar do dono
        assertThat(query(db, "SELECT count(*)::text FROM account WHERE gatinho IS NULL OR gatinho NOT BETWEEN 1 AND 10"))
                .containsExactly("0");
        assertThat(query(db, "SELECT count(*)::text FROM account a JOIN owner o ON o.id = a.owner_id WHERE a.gatinho = o.avatar"))
                .containsExactly("0");
        // as 9 primeiras de A usam os 9 gatinhos livres, sem repetir; B não repete
        assertThat(query(db, "SELECT count(DISTINCT gatinho)::text FROM (SELECT gatinho FROM account WHERE owner_id = 1"
                + " ORDER BY id LIMIT 9) x")).containsExactly("9");
        assertThat(query(db, "SELECT count(DISTINCT gatinho)::text FROM account WHERE owner_id = 2")).containsExactly("2");
        // nada apagado
        assertThat(query(db, "SELECT count(*)::text FROM account")).containsExactly("13");
        // fora de 1 a 10 o banco recusa; sem informar, nasce com um válido
        assertRecusa(db, "UPDATE account SET gatinho = 11 WHERE id = 1");
        exec(db, "INSERT INTO account (owner_id, nome, moeda) VALUES (2, 'B3', 'BRL')");
        assertThat(query(db, "SELECT (gatinho BETWEEN 1 AND 10)::text FROM account WHERE nome = 'B3'")).containsExactly("true");
    }

    // ------------------------------------------------------------------ apoio

    private static int contador;

    /** Um banco vazio por teste, no mesmo container. */
    private static String novoBanco() throws SQLException {
        String nome = "m" + (++contador);
        try (Connection c = DriverManager.getConnection(PG.getJdbcUrl(), PG.getUsername(), PG.getPassword());
             Statement s = c.createStatement()) {
            s.execute("CREATE DATABASE " + nome);
        }
        return nome;
    }

    private static String url(String db) {
        return PG.getJdbcUrl().replaceFirst("/[^/?]+(\\?|$)", "/" + db + "$1");
    }

    /** Mesma configuração do application.yml. */
    private static Flyway flyway(String db) {
        return flyway(db, "latest");
    }

    /** Só até a versão {@code alvo} (para pôr dados "de antes" de uma migração). */
    private static Flyway flyway(String db, String alvo) {
        return Flyway.configure()
                .target(alvo)
                .dataSource(url(db), PG.getUsername(), PG.getPassword())
                .locations("classpath:db/migration")
                .baselineOnMigrate(true)
                .baselineVersion("1")
                .load();
    }

    private static void exec(String db, String sql) throws SQLException {
        try (Connection c = DriverManager.getConnection(url(db), PG.getUsername(), PG.getPassword());
             Statement s = c.createStatement()) {
            s.execute(sql);
        }
    }

    private static List<String> query(String db, String sql) throws SQLException {
        try (Connection c = DriverManager.getConnection(url(db), PG.getUsername(), PG.getPassword());
             Statement s = c.createStatement();
             ResultSet rs = s.executeQuery(sql)) {
            List<String> out = new ArrayList<>();
            while (rs.next()) {
                out.add(rs.getString(1));
            }
            return out;
        }
    }

    private static void assertRecusa(String db, String sql) {
        assertThatThrownBy(() -> exec(db, sql)).as(sql).isInstanceOf(SQLException.class);
    }

    private static String recurso(String path) throws IOException {
        try (InputStream in = MigrationTest.class.getClassLoader().getResourceAsStream(path)) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
