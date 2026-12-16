package com.studyfy.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.io.Reader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Properties;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

/** The production profile refuses empty secrets and every secret value written in the repository. */
class ProductionSecretsCheckTest {
    private static final String RANDOM_SECRET = "9f2c4e7a1b3d5f60718293a4b5c6d7e8f9a0b1c2d3e4f5061728394a5b6c7d8e";
    private static final String RANDOM_PASSWORD = "5d0c8e2f4a6b19374c5e6f708192a3b4";

    @Test
    void acceptsRandomValues() {
        assertThatCode(() -> ProductionSecretsCheck.check(RANDOM_SECRET, RANDOM_PASSWORD)).doesNotThrowAnyException();
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   ", "dev-only-secret-0123456789abcdef0123456789abcdef",
            "test-only-secret-0123456789abcdef0123456789abcdef", "change-me-to-a-long-random-secret",
            "local-compose-secret-0123456789abcdef0123456789", "DEV-ONLY-SECRET-0123456789ABCDEF0123456789ABCDEF"})
    void refusesAnEmptyOrPublishedJwtSecret(String secret) {
        assertThatThrownBy(() -> ProductionSecretsCheck.check(secret, RANDOM_PASSWORD))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageStartingWith("Set JWT_SECRET");
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", " ", "studyfy", "Studyfy ", "change-me", "change-me-please"})
    void refusesAnEmptyOrPublishedDatabasePassword(String password) {
        assertThatThrownBy(() -> ProductionSecretsCheck.check(RANDOM_SECRET, password))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageStartingWith("Set DB_PASSWORD");
    }

    /** Reads the real files, so a new placeholder added to any of them without updating the check fails here. */
    @Test
    void refusesEverySecretWrittenInTheRepositoryConfig() throws IOException {
        Path backend = Path.of("").toAbsolutePath();
        Path root = backend.getParent();
        List<String> jwtSecrets = new ArrayList<>();
        List<String> dbPasswords = new ArrayList<>();

        for (Path file : List.of(backend.resolve("src/main/resources/application.properties"),
                backend.resolve("src/test/resources/application.properties"))) {
            Properties p = load(file);
            jwtSecrets.add(defaultOf(p.getProperty("studyfy.jwt.secret")));
            dbPasswords.add(defaultOf(p.getProperty("spring.datasource.password")));
        }
        Properties example = load(root.resolve(".env.example"));
        jwtSecrets.add(example.getProperty("JWT_SECRET"));
        dbPasswords.add(example.getProperty("DB_PASSWORD"));
        // Literal values in docker-compose.yml (an interpolated "${...}" value is not a literal)
        Matcher literal = Pattern.compile("(?m)^\\s*(POSTGRES_PASSWORD|DB_PASSWORD|JWT_SECRET):\\s*([^$\\s#][^\\s#]*)")
                .matcher(Files.readString(root.resolve("docker-compose.yml")));
        while (literal.find()) {
            (literal.group(1).equals("JWT_SECRET") ? jwtSecrets : dbPasswords).add(literal.group(2));
        }

        assertThat(jwtSecrets).doesNotContainNull().hasSizeGreaterThanOrEqualTo(3);
        assertThat(dbPasswords).doesNotContainNull().hasSizeGreaterThanOrEqualTo(4);
        for (String secret : jwtSecrets) {
            assertThatThrownBy(() -> ProductionSecretsCheck.check(secret, RANDOM_PASSWORD))
                    .hasMessageStartingWith("Set JWT_SECRET");
        }
        for (String password : dbPasswords) {
            assertThatThrownBy(() -> ProductionSecretsCheck.check(RANDOM_SECRET, password))
                    .hasMessageStartingWith("Set DB_PASSWORD");
        }
    }

    private static Properties load(Path file) throws IOException {
        Properties p = new Properties();
        try (Reader r = Files.newBufferedReader(file)) {
            p.load(r);
        }
        return p;
    }

    /** "${NAME:default}" gives the default; a plain value is returned as it is. */
    private static String defaultOf(String value) {
        Matcher m = Pattern.compile("^\\$\\{[A-Z_]+:(.*)}$").matcher(value);
        return m.matches() ? m.group(1) : value;
    }
}
