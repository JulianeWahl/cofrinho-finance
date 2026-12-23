package com.cofrinhofinance.telegram;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

interface TelegramVinculoRepository extends JpaRepository<TelegramVinculo, Long> {

    List<TelegramVinculo> findByCodigoHashAndUsadoEmIsNullOrderByIdDesc(String codigoHash);

    List<TelegramVinculo> findByOwnerIdAndUsadoEmIsNull(Long ownerId);
}
