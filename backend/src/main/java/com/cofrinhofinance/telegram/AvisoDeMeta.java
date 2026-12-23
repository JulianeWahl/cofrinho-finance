package com.cofrinhofinance.telegram;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import com.cofrinhofinance.common.MoneyFormat;
import com.cofrinhofinance.owner.OwnerRepository;
import com.cofrinhofinance.pote.PoteDtos.MetaAtingida;
import com.cofrinhofinance.pote.PoteMovimento;

/**
 * Pote chegou na meta por um aporte feito no app: avisa no Telegram depois de gravar.
 * (Pelo bot, a própria resposta do /pote já comemora.)
 */
@Component
class AvisoDeMeta {

    private final OwnerRepository owners;
    private final TelegramSender sender;

    AvisoDeMeta(OwnerRepository owners, TelegramSender sender) {
        this.owners = owners;
        this.sender = sender;
    }

    @TransactionalEventListener
    void metaAtingida(MetaAtingida e) {
        if (e.origem() == PoteMovimento.Origem.TELEGRAM || !sender.ativo()) {
            return;
        }
        owners.findById(e.ownerId()).filter(o -> !o.isDesativado()).map(o -> o.getTelegramChatId()).ifPresent(chat -> sender.enviar(chat, texto(e)));
    }

    static String texto(MetaAtingida e) {
        return "🎉 Meta batida! O pote " + e.nome() + " chegou em " + MoneyFormat.format(e.meta(), e.moeda()) + ".";
    }
}
