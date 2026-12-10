package com.studyfy.common;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.studyfy.support.ApiTestBase;
import org.junit.jupiter.api.Test;

/** The SPA fallback must never swallow real assets, missing files or API paths. Uses test-only files in static/. */
class SpaRoutingIntegrationTest extends ApiTestBase {

    @Test
    void clientRoutesGetIndexHtml() throws Exception {
        for (String route : new String[] {"/matters", "/plan", "/profile/anything/deep"}) {
            mvc.perform(get(route)).andExpect(status().isOk()).andExpect(content().string(containsString("spa-test-index")));
        }
    }

    @Test
    void realAssetsAreServedAsThemselves() throws Exception {
        mvc.perform(get("/assets/app-test.js"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/javascript"))
                .andExpect(content().string(containsString("spa-test-asset")));
    }

    @Test
    void missingFilesAre404NotIndexHtml() throws Exception {
        mvc.perform(get("/assets/missing-file.js")).andExpect(status().isNotFound());
        mvc.perform(get("/favicon-missing.ico")).andExpect(status().isNotFound());
    }

    @Test
    void unknownApiPathsStayApiErrors() throws Exception {
        mvc.perform(get("/api/does-not-exist"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
        String token = registerAndGetToken();
        mvc.perform(get("/api/does-not-exist").header("Authorization", bearer(token)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }
}
