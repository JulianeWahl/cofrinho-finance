package com.cofrinhofinance.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;

class IpDoClienteTest {

    @Test
    void semProxyConhecidoNuncaConfiaNoCabecalho() {
        IpDoCliente ips = new IpDoCliente(List.of());
        assertThat(ips.resolver("203.0.113.9", List.of("1.2.3.4"))).isEqualTo("203.0.113.9");
    }

    @Test
    void cabecalhoDeQuemNaoEProxyEIgnorado() {
        IpDoCliente ips = new IpDoCliente(List.of("172.16.0.0/12"));
        // chamada direta (não veio do Traefik): o X-Forwarded-For forjado não vale
        assertThat(ips.resolver("203.0.113.9", List.of("1.2.3.4"))).isEqualTo("203.0.113.9");
    }

    @Test
    void doProxyConhecidoPegaOPrimeiroDeForaDaDireitaParaAEsquerda() {
        IpDoCliente ips = new IpDoCliente(List.of("172.16.0.0/12", "10.0.0.0/8"));
        assertThat(ips.resolver("172.18.0.5", List.of("203.0.113.9"))).isEqualTo("203.0.113.9");
        // o cliente pôs um IP falso à esquerda; o proxy acrescentou o verdadeiro à direita
        assertThat(ips.resolver("172.18.0.5", List.of("6.6.6.6, 203.0.113.9"))).isEqualTo("203.0.113.9");
        // dois proxies conhecidos na frente
        assertThat(ips.resolver("172.18.0.5", List.of("203.0.113.9, 10.1.2.3"))).isEqualTo("203.0.113.9");
        // vários cabeçalhos contam como uma lista só
        assertThat(ips.resolver("172.18.0.5", List.of("6.6.6.6", "203.0.113.9"))).isEqualTo("203.0.113.9");
        // lixo na cadeia ou cabeçalho vazio: fica o endereço da conexão
        assertThat(ips.resolver("172.18.0.5", List.of("evil.example.com"))).isEqualTo("172.18.0.5");
        assertThat(ips.resolver("172.18.0.5", List.of())).isEqualTo("172.18.0.5");
    }

    @Test
    void ipv6EFaixaInvalida() {
        IpDoCliente ips = new IpDoCliente(List.of("::1", "fd00::/8"));
        assertThat(ips.resolver("0:0:0:0:0:0:0:1", List.of("2001:db8::7"))).isEqualTo("2001:db8::7");
        assertThat(ips.resolver("fd12::1", List.of("2001:db8::7"))).isEqualTo("2001:db8::7");
        assertThatThrownBy(() -> new IpDoCliente(List.of("proxy.local"))).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new IpDoCliente(List.of("10.0.0.0/40"))).isInstanceOf(IllegalStateException.class);
    }
}
