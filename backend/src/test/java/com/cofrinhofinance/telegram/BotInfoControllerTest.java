package com.cofrinhofinance.telegram;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class BotInfoControllerTest {

    @Test
    void montaOLinkDoTelegramComOuSemArroba() {
        assertThat(BotInfoController.info("meu_cofrinho_bot").link()).isEqualTo("https://t.me/meu_cofrinho_bot");
        assertThat(BotInfoController.info(" @meu_cofrinho_bot ").usuario()).isEqualTo("meu_cofrinho_bot");
    }

    @Test
    void vazioOuInvalidoContaComoNaoConfigurado() {
        assertThat(BotInfoController.info(null).link()).isNull();
        assertThat(BotInfoController.info("").link()).isNull();
        assertThat(BotInfoController.info("bot/../x").link()).isNull();
        assertThat(BotInfoController.info("abc").link()).isNull();
    }
}
