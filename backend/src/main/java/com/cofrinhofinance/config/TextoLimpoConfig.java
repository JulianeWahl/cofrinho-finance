package com.cofrinhofinance.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.cofrinhofinance.common.validacao.TextoLimpo;

import tools.jackson.core.JsonParser;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.JacksonModule;
import tools.jackson.databind.ValueDeserializer;
import tools.jackson.databind.deser.jdk.StringDeserializer;
import tools.jackson.databind.module.SimpleModule;

/**
 * Todo texto que chega em JSON passa pelo {@link TextoLimpo} antes de virar objeto:
 * um lugar só, em vez de cada serviço lembrar de limpar.
 * Senhas ficam de fora (anote o campo com {@code @JsonDeserialize(using = TextoCru.class)}).
 */
@Configuration(proxyBeanMethods = false)
public class TextoLimpoConfig {

    @Bean
    JacksonModule textoLimpoModule() {
        SimpleModule m = new SimpleModule("texto-limpo");
        m.addDeserializer(String.class, new Limpo());
        return m;
    }

    static final class Limpo extends ValueDeserializer<String> {
        @Override
        public String deserialize(JsonParser p, DeserializationContext ctxt) {
            return TextoLimpo.limpar(StringDeserializer.instance.deserialize(p, ctxt));
        }
    }

    /** Texto exatamente como veio (senhas: um espaço no fim faz parte delas). */
    public static final class TextoCru extends ValueDeserializer<String> {
        @Override
        public String deserialize(JsonParser p, DeserializationContext ctxt) {
            return StringDeserializer.instance.deserialize(p, ctxt);
        }
    }
}
