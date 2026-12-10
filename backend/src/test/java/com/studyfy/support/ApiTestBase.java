package com.studyfy.support;

import static org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

/**
 * Base for API integration tests: full Spring context against the real test database
 * (docker compose, database studyfy_test). Each test uses fresh random accounts, so tests never collide.
 */
@SpringBootTest
@Import(TestClockConfig.class)
public abstract class ApiTestBase {
    @Autowired
    protected WebApplicationContext context;

    @Autowired
    protected MutableClock clock;

    protected MockMvc mvc;

    @BeforeEach
    void setUpMockMvc() {
        mvc = MockMvcBuilders.webAppContextSetup(context).apply(springSecurity()).build();
    }

    @AfterEach
    void resetClock() {
        clock.reset();
    }

    protected static String uniqueEmail() {
        return "user-" + UUID.randomUUID() + "@example.test";
    }

    /** Registers a new random user and returns its bearer token. */
    protected String registerAndGetToken() throws Exception {
        String body = """
                {"email":"%s","password":"correct-horse-1","displayName":"Test"}""".formatted(uniqueEmail());
        String json = mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(json, "$.token");
    }

    protected static String bearer(String token) {
        return "Bearer " + token;
    }
}
