package com.cofrinhofinance.config;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.unit.DataSize;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Tamanho máximo do corpo das requisições que não são upload. O JSON comum é pequeno
 * ({@code app.corpo-json.max}, 512 KB); a confirmação de importação leva até 5 mil
 * lançamentos ({@code app.corpo-json.importacao}, 5 MB); arquivos (multipart) têm o limite
 * próprio do Spring (6 MB). Acima disso: 413, antes de ler o corpo inteiro na memória.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class LimiteDoCorpo extends OncePerRequestFilter {

    static final String MENSAGEM = "Os dados enviados são grandes demais.";

    private final long max;
    private final long maxImportacao;

    public LimiteDoCorpo(@Value("${app.corpo-json.max:512KB}") DataSize max,
                         @Value("${app.corpo-json.importacao:5MB}") DataSize maxImportacao) {
        this.max = max.toBytes();
        this.maxImportacao = maxImportacao.toBytes();
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String tipo = req.getContentType();
        if (tipo != null && tipo.toLowerCase().startsWith(MediaType.MULTIPART_FORM_DATA_VALUE)) {
            chain.doFilter(req, res);   // upload: limite do multipart
            return;
        }
        long limite = req.getRequestURI().startsWith("/api/imports/") ? maxImportacao : max;
        if (req.getContentLengthLong() > limite) {
            recusar(res);
            return;
        }
        // sem Content-Length (chunked): conta enquanto lê
        try {
            chain.doFilter(new Limitado(req, limite), res);
        } catch (GrandeDemais e) {
            if (!res.isCommitted()) {
                res.reset();
                recusar(res);
            }
        }
    }

    private static void recusar(HttpServletResponse res) throws IOException {
        res.setStatus(HttpStatus.CONTENT_TOO_LARGE.value());
        res.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        res.setCharacterEncoding(StandardCharsets.UTF_8.name());
        res.getWriter().write("{\"status\":413,\"title\":\"Content Too Large\",\"detail\":\"" + MENSAGEM + "\"}");
    }

    /** Passou do limite no meio da leitura (o tratador de erros transforma em 413). */
    public static final class GrandeDemais extends IOException {
        GrandeDemais() {
            super(MENSAGEM);
        }
    }

    private static final class Limitado extends HttpServletRequestWrapper {
        private final long limite;
        private ServletInputStream stream;

        Limitado(HttpServletRequest req, long limite) {
            super(req);
            this.limite = limite;
        }

        @Override
        public ServletInputStream getInputStream() throws IOException {
            if (stream == null) {
                stream = new Contador(super.getInputStream(), limite);
            }
            return stream;
        }
    }

    private static final class Contador extends ServletInputStream {
        private final ServletInputStream in;
        private final long limite;
        private long lidos;

        Contador(ServletInputStream in, long limite) {
            this.in = in;
            this.limite = limite;
        }

        private void contar(long n) throws GrandeDemais {
            if (n > 0 && (lidos += n) > limite) {
                throw new GrandeDemais();
            }
        }

        @Override
        public int read() throws IOException {
            int b = in.read();
            contar(b < 0 ? 0 : 1);
            return b;
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            int n = in.read(b, off, len);
            contar(n);
            return n;
        }

        @Override
        public boolean isFinished() {
            return in.isFinished();
        }

        @Override
        public boolean isReady() {
            return in.isReady();
        }

        @Override
        public void setReadListener(ReadListener listener) {
            in.setReadListener(listener);
        }
    }
}
