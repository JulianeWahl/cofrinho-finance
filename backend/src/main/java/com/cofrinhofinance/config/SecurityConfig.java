package com.cofrinhofinance.config;

import java.nio.charset.StandardCharsets;
import java.util.List;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.util.StringUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.cofrinhofinance.admin.SoAdmin;
import com.cofrinhofinance.auth.SessaoJwtValidator;

/**
 * API stateless: sem sessão e sem cookies, autenticação só por "Authorization: Bearer <jwt>".
 * Por isso CSRF fica desligado (não há credencial enviada automaticamente pelo navegador).
 */
@Configuration(proxyBeanMethods = false)
public class SecurityConfig {

    static final MacAlgorithm ALGORITHM = MacAlgorithm.HS256;
    private static final int MIN_SECRET_BYTES = 32;

    @Bean
    SecurityFilterChain api(HttpSecurity http, SoAdmin soAdmin) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(Customizer.withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .httpBasic(b -> b.disable())
                .formLogin(f -> f.disable())
                .logout(l -> l.disable())
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/auth/login", "/api/auth/cadastro",
                                "/api/auth/confirmar-email", "/api/auth/reenviar-codigo",
                                "/api/auth/esqueci-senha", "/api/auth/redefinir-senha", "/api/auth/google").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/auth/cadastro", "/api/convites/*").permitAll()
                        // protegido pelo header secreto do Telegram (validado no controller, etapa 6)
                        .requestMatchers(HttpMethod.POST, "/api/integration/telegram-webhook").permitAll()
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        // sem isto, um erro numa rota pública vira 401 ao ser encaminhado para /error
                        .requestMatchers("/error").permitAll()
                        // papel lido no banco a cada pedido: quem não é admin leva 403 em tudo aqui
                        .requestMatchers("/api/admin/**").access(soAdmin)
                        .anyRequest().authenticated())
                .oauth2ResourceServer(rs -> rs.jwt(Customizer.withDefaults()));
        return http.build();
    }

    @Bean
    SecretKey jwtKey(AppProperties props) {
        String secret = props.jwt().secret();
        if (!StringUtils.hasText(secret) || secret.getBytes(StandardCharsets.UTF_8).length < MIN_SECRET_BYTES) {
            throw new IllegalStateException(
                    "JWT_SECRET ausente ou curto demais (mínimo " + MIN_SECRET_BYTES + " bytes). "
                            + "Gere um com: openssl rand -base64 48");
        }
        return new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    @Bean
    JwtEncoder jwtEncoder(SecretKey jwtKey) {
        return NimbusJwtEncoder.withSecretKey(jwtKey).algorithm(ALGORITHM).build();
    }

    /** Valida assinatura, expiração, emissor e se a sessão do token continua aberta. */
    @Bean
    JwtDecoder jwtDecoder(SecretKey jwtKey, AppProperties props, SessaoJwtValidator sessaoAberta) {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(jwtKey).macAlgorithm(ALGORITHM).build();
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
                JwtValidators.createDefaultWithIssuer(props.jwt().issuer()), sessaoAberta));
        return decoder;
    }

    /** CORS apenas para as origens do frontend configuradas em CORS_ALLOWED_ORIGINS. */
    @Bean
    CorsConfigurationSource corsConfigurationSource(AppProperties props) {
        CorsConfiguration cfg = new CorsConfiguration();
        cfg.setAllowedOrigins(props.cors().allowedOrigins().stream().map(String::trim).filter(StringUtils::hasText).toList());
        cfg.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cfg.setAllowedHeaders(List.of("Authorization", "Content-Type"));
        cfg.setExposedHeaders(List.of("Location"));
        cfg.setAllowCredentials(false);
        cfg.setMaxAge(3600L);
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cfg);
        return source;
    }
}
