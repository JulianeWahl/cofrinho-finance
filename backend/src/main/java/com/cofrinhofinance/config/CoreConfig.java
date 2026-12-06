package com.cofrinhofinance.config;

import java.time.Clock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration(proxyBeanMethods = false)
public class CoreConfig {

    /** Relógio no fuso do usuário: "hoje" é calculado nele (e pode ser fixado em testes). */
    @Bean
    Clock clock(AppProperties props) {
        return Clock.system(props.timezone());
    }

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }
}
