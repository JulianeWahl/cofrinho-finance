package com.cofrinhofinance.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import com.cofrinhofinance.TestAuth;
import com.cofrinhofinance.TestcontainersConfig;
import com.cofrinhofinance.owner.OwnerRepository;
import com.jayway.jsonpath.JsonPath;

/** Cada conta tem um dos 10 gatinhos dos avatares: nasce com um livre, troca na hora, só de 1 a 10. */
@SpringBootTest
@ActiveProfiles("test")
@Import(TestcontainersConfig.class)
@Transactional
class GatinhoDaContaIntegrationTest {

    @Autowired WebApplicationContext context;
    @Autowired OwnerRepository owners;

    MockMvc mvc;
    int avatar;

    @BeforeEach
    void autenticar() throws Exception {
        mvc = TestAuth.authenticatedMvc(context);
        avatar = owners.findById(TestAuth.adminId(context)).orElseThrow().getAvatar();
    }

    private int criar(String json) throws Exception {
        String corpo = mvc.perform(post("/api/accounts").contentType(MediaType.APPLICATION_JSON).content(json))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(corpo, "$.id");
    }

    private int gatinho(int id) throws Exception {
        return JsonPath.read(mvc.perform(get("/api/accounts/" + id)).andReturn().getResponse().getContentAsString(),
                "$.gatinho");
    }

    @Test
    void contaNovaNasceComUmGatinhoValidoDiferenteDoAvatarESemRepetir() throws Exception {
        Set<Integer> vistos = new HashSet<>();
        // 9 contas: cabem nos 9 gatinhos livres (todos menos o do avatar), sem repetir
        for (int i = 0; i < 9; i++) {
            int id = criar("{\"nome\": \"Conta " + i + "\", \"moeda\": \"BRL\"}");
            int g = gatinho(id);
            assertThat(g).isBetween(1, 10).isNotEqualTo(avatar);
            vistos.add(g);
        }
        assertThat(vistos).hasSize(9);
        // a 10ª ainda recebe um válido, que só pode repetir (nunca o avatar)
        int decima = criar("{\"nome\": \"Conta 10\", \"moeda\": \"BRL\"}");
        assertThat(gatinho(decima)).isBetween(1, 10).isNotEqualTo(avatar);
    }

    @Test
    void cartaoTambemTemGatinhoEDaParaEscolherAoCriar() throws Exception {
        int cartao = criar("""
                {"nome": "Black", "moeda": "BRL", "tipo": "CARTAO", "limite": 1000,
                 "diaFechamento": 3, "diaVencimento": 10}""");
        assertThat(gatinho(cartao)).isBetween(1, 10);

        int escolhido = criar("{\"nome\": \"Poupança\", \"moeda\": \"BRL\", \"tipo\": \"POUPANCA\", \"gatinho\": 7}");
        assertThat(gatinho(escolhido)).isEqualTo(7);
    }

    @Test
    void trocaOGatinhoNaHora() throws Exception {
        int id = criar("{\"nome\": \"Nubank\", \"moeda\": \"BRL\"}");
        mvc.perform(put("/api/accounts/" + id + "/gatinho").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"gatinho\": 4}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gatinho").value(4));
        assertThat(gatinho(id)).isEqualTo(4);
        List<Integer> todos = JsonPath.read(mvc.perform(get("/api/accounts")).andReturn().getResponse()
                .getContentAsString(), "$[*].gatinho");
        assertThat(todos).containsExactly(4);
    }

    @Test
    void recusaGatinhoForaDe1a10Com400() throws Exception {
        int id = criar("{\"nome\": \"Nubank\", \"moeda\": \"BRL\"}");
        for (String ruim : List.of("0", "11", "-1", "null")) {
            mvc.perform(put("/api/accounts/" + id + "/gatinho").contentType(MediaType.APPLICATION_JSON)
                            .content("{\"gatinho\": " + ruim + "}"))
                    .andExpect(status().isBadRequest());
        }
        mvc.perform(post("/api/accounts").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nome\": \"Wise\", \"moeda\": \"EUR\", \"gatinho\": 11}"))
                .andExpect(status().isBadRequest());
        assertThat(gatinho(id)).isBetween(1, 10);
    }

    @Test
    void naoTrocaOGatinhoDaContaDeOutraPessoa() throws Exception {
        int id = criar("{\"nome\": \"Nubank\", \"moeda\": \"BRL\"}");
        MockMvc outra = TestAuth.novoUsuario(context, "outra.gatinho@exemplo.com");
        outra.perform(put("/api/accounts/" + id + "/gatinho").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"gatinho\": 4}"))
                .andExpect(status().isNotFound());
    }
}
