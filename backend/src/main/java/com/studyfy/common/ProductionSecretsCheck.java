package com.studyfy.common;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Under the 'prod' profile, startup fails when the JWT secret or the database password is empty or is a value
 * published in this repository: the development and test defaults, the .env.example placeholders and the
 * docker-compose fallback used before publication. JwtService still enforces the 32-byte minimum.
 */
@Component
@Profile("prod")
public class ProductionSecretsCheck {
    /** Parts of the secret values written in this repository's config files, docs and history. */
    static final List<String> PUBLISHED_MARKERS = List.of("dev-only", "test-only", "change-me", "local-compose");
    /** Database passwords written in this repository: the local development default and the .env.example one. */
    static final Set<String> PUBLISHED_DB_PASSWORDS = Set.of("studyfy", "change-me");

    public ProductionSecretsCheck(
            @Value("${studyfy.jwt.secret}") String jwtSecret,
            @Value("${spring.datasource.password}") String dbPassword) {
        check(jwtSecret, dbPassword);
    }

    static void check(String jwtSecret, String dbPassword) {
        if (isPublishedOrEmpty(jwtSecret)) {
            throw new IllegalStateException(
                    "Set JWT_SECRET to at least 32 random bytes: production refuses an empty value or one published in the repository");
        }
        if (isPublishedOrEmpty(dbPassword) || PUBLISHED_DB_PASSWORDS.contains(normalise(dbPassword))) {
            throw new IllegalStateException(
                    "Set DB_PASSWORD to a random value: production refuses an empty value or one published in the repository");
        }
    }

    private static boolean isPublishedOrEmpty(String value) {
        String v = normalise(value);
        return v.isEmpty() || PUBLISHED_MARKERS.stream().anyMatch(v::contains);
    }

    private static String normalise(String value) {
        return value == null ? "" : value.strip().toLowerCase(Locale.ROOT);
    }
}
