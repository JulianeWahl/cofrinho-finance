package com.moneyflow.auth;

import java.time.Instant;

public record LoginResponse(String token, String tokenType, Instant expiresAt, OwnerResponse owner) {
}
