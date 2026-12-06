package com.cofrinhofinance.insight;

import java.time.YearMonth;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.cofrinhofinance.common.Moeda;
import com.cofrinhofinance.insight.InsightService.InsightsResponse;
import com.cofrinhofinance.owner.CurrentOwner;

@RestController
@RequestMapping("/api/insights")
class InsightController {

    private final InsightService service;
    private final CurrentOwner currentOwner;

    InsightController(InsightService service, CurrentOwner currentOwner) {
        this.service = service;
        this.currentOwner = currentOwner;
    }

    /** ?accountId= ou ?moeda= (opcionais), ?mes=AAAA-MM (padrão: mês corrente). */
    @GetMapping
    InsightsResponse insights(@RequestParam(required = false) Long accountId,
                              @RequestParam(required = false) Moeda moeda,
                              @RequestParam(required = false) @DateTimeFormat(pattern = "yyyy-MM") YearMonth mes) {
        return service.insights(currentOwner.id(), accountId, moeda, mes);
    }
}
