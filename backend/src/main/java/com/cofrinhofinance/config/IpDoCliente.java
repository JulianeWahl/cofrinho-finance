package com.cofrinhofinance.config;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.List;
import java.util.regex.Pattern;

import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import jakarta.servlet.http.HttpServletRequest;

/**
 * O IP de quem chamou, para os limites de tentativas. O X-Forwarded-For só vale quando a
 * conexão vem de um proxy conhecido (TRUSTED_PROXIES): aí ele é lido da direita para a
 * esquerda, pulando os proxies conhecidos, e o primeiro endereço de fora é o cliente.
 * Quem chama direto não consegue escolher o próprio IP mandando o cabeçalho.
 */
@Component
public class IpDoCliente {

    /** Só dígitos, pontos, dois-pontos e hex: nada de nome de host (que faria consulta de DNS). */
    private static final Pattern IP_LITERAL = Pattern.compile("[0-9A-Fa-f:.]{2,45}");

    private final List<Faixa> confiaveis;

    @org.springframework.beans.factory.annotation.Autowired
    public IpDoCliente(AppProperties props) {
        this(props.proxiesConfiaveis());
    }

    IpDoCliente(List<String> proxies) {
        this.confiaveis = proxies == null ? List.of()
                : proxies.stream().map(String::trim).filter(StringUtils::hasText).map(Faixa::de).toList();
    }

    public String de(HttpServletRequest req) {
        return resolver(req.getRemoteAddr(), req.getHeaders("X-Forwarded-For") == null ? List.of()
                : java.util.Collections.list(req.getHeaders("X-Forwarded-For")));
    }

    String resolver(String remoto, List<String> cabecalhos) {
        if (!confiavel(remoto)) {
            return remoto;
        }
        List<String> cadeia = cabecalhos.stream().flatMap(h -> java.util.Arrays.stream(h.split(",")))
                .map(String::trim).filter(StringUtils::hasText).toList();
        for (int i = cadeia.size() - 1; i >= 0; i--) {
            String ip = cadeia.get(i);
            if (!IP_LITERAL.matcher(ip).matches()) {
                return remoto; // lixo na cadeia: não dá para confiar em nada à esquerda
            }
            if (!confiavel(ip)) {
                return ip;
            }
        }
        return remoto;
    }

    private boolean confiavel(String ip) {
        if (ip == null || !IP_LITERAL.matcher(ip).matches()) {
            return false;
        }
        try {
            byte[] b = InetAddress.getByName(ip).getAddress();
            return confiaveis.stream().anyMatch(f -> f.contem(b));
        } catch (UnknownHostException e) {
            return false;
        }
    }

    /** "10.0.0.0/8", "172.16.0.0/12", "127.0.0.1" ou "::1". */
    private record Faixa(byte[] rede, int bits) {

        static Faixa de(String s) {
            String[] p = s.split("/", 2);
            if (!IP_LITERAL.matcher(p[0]).matches()) {
                throw new IllegalStateException("TRUSTED_PROXIES: \"" + s + "\" não é um IP ou faixa CIDR.");
            }
            try {
                byte[] rede = InetAddress.getByName(p[0]).getAddress();
                int bits = p.length == 2 ? Integer.parseInt(p[1]) : rede.length * 8;
                if (bits < 0 || bits > rede.length * 8) {
                    throw new IllegalStateException("TRUSTED_PROXIES: máscara inválida em \"" + s + "\".");
                }
                return new Faixa(rede, bits);
            } catch (UnknownHostException | NumberFormatException e) {
                throw new IllegalStateException("TRUSTED_PROXIES: \"" + s + "\" não é um IP ou faixa CIDR.");
            }
        }

        boolean contem(byte[] ip) {
            if (ip.length != rede.length) {
                return false;
            }
            int cheios = bits / 8, resto = bits % 8;
            for (int i = 0; i < cheios; i++) {
                if (ip[i] != rede[i]) {
                    return false;
                }
            }
            if (resto == 0) {
                return true;
            }
            int mascara = (0xFF << (8 - resto)) & 0xFF;
            return (ip[cheios] & mascara) == (rede[cheios] & mascara);
        }
    }
}
