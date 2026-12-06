package com.cofrinhofinance;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import com.jayway.jsonpath.JsonPath;

/** Helper de testes: MockMvc já autenticado via login real. */
public final class TestAuth {

    public static final String ADMIN_EMAIL = "admin@teste.local";
    public static final String ADMIN_PASSWORD = "senha-de-teste";

    private TestAuth() {
    }

    /** MockMvc que envia o JWT do usuário de teste em todas as requisições. */
    public static MockMvc authenticatedMvc(WebApplicationContext context) throws Exception {
        MockMvc anon = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
        String body = anon.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\": \"%s\", \"senha\": \"%s\"}".formatted(ADMIN_EMAIL, ADMIN_PASSWORD)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String token = JsonPath.read(body, "$.token");
        return MockMvcBuilders.webAppContextSetup(context)
                .apply(springSecurity())
                .defaultRequest(get("/").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .build();
    }
}
