package com.cofrinhofinance;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class CofrinhoFinanceApplication {

    public static void main(String[] args) {
        SpringApplication.run(CofrinhoFinanceApplication.class, args);
    }
}
