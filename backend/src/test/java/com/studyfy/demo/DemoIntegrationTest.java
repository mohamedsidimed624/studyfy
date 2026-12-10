package com.studyfy.demo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.studyfy.support.StudentApiTestBase;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

/** Demo accounts: seeded, labelled data and simulated time that only demo accounts can use. */
class DemoIntegrationTest extends StudentApiTestBase {

    private ResultActions seed(String token) throws Exception {
        return mvc.perform(post("/api/demo/seed").header("Authorization", bearer(token)));
    }

    private ResultActions advance(String token, String advance) throws Exception {
        return mvc.perform(post("/api/demo/clock").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content("{\"advance\":\"%s\"}".formatted(advance)));
    }

    @Test
    void seedingMakesALabelledDemoWeekWithAPlanAndCalibrationHistory() throws Exception {
        String token = registerAndGetToken();
        seed(token).andExpect(status().isOk()).andExpect(jsonPath("$.active").value(true))
                .andExpect(jsonPath("$.offsetMin").value(0));

        mvc.perform(get("/api/auth/me").header("Authorization", bearer(token))).andExpect(jsonPath("$.demo").value(true));
        mvc.perform(get("/api/profile").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.onboardingCompleted").value(true));
        String tasks = mvc.perform(get("/api/tasks").header("Authorization", bearer(token)))
                .andReturn().getResponse().getContentAsString();
        assertThat((List<Object>) JsonPath.read(tasks, "$")).hasSize(8);
        String plan = plan(token);
        assertThat((Integer) JsonPath.read(plan, "$.plan.version")).as("version 1 is the made-up past week")
                .isEqualTo(2);
        assertThat((Double) JsonPath.read(plan, "$.plan.ratios.READING")).as("readings ran long before")
                .isGreaterThan(1.0);
        assertThat((Boolean) JsonPath.read(today(token), "$.hasPlan")).isTrue();

        // seeding again starts the demo over instead of piling up data
        advance(token, "NEXT_MORNING").andExpect(status().isOk());
        seed(token).andExpect(status().isOk()).andExpect(jsonPath("$.offsetMin").value(0));
        String again = mvc.perform(get("/api/tasks").header("Authorization", bearer(token)))
                .andReturn().getResponse().getContentAsString();
        assertThat((List<Object>) JsonPath.read(again, "$")).hasSize(8);
    }

    @Test
    void simulatedTimeMovesTheDemoStudentsDayOnly() throws Exception {
        String token = student();
        String real = student();
        clock.set(MONDAY_9_PARIS);
        mvc.perform(post("/api/demo/seed").header("Authorization", bearer(token))).andExpect(status().isOk());

        advance(token, "NEXT_MORNING").andExpect(status().isOk())
                .andExpect(jsonPath("$.now").value("2026-12-15T09:00:00"));
        assertThat((String) JsonPath.read(today(token), "$.date")).isEqualTo("2026-12-15");
        assertThat((Boolean) JsonPath.read(plan(token), "$.stale")).as("a new day: the plan can be updated").isTrue();
        advance(token, "PLUS_3_HOURS").andExpect(jsonPath("$.now").value("2026-12-15T12:00:00"));
        advance(token, "RESET").andExpect(jsonPath("$.offsetMin").value(0));
        assertThat((String) JsonPath.read(today(token), "$.date")).isEqualTo(MONDAY);

        advance(real, "NEXT_MORNING").andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("NOT_A_DEMO_ACCOUNT"));
        assertThat((String) JsonPath.read(today(real), "$.date")).isEqualTo(MONDAY);
        advance(token, "SOMEDAY").andExpect(status().isBadRequest());
    }

    @Test
    void aRealAccountWithDataIsNeverOverwritten() throws Exception {
        String token = student();
        addTask(token, "My real essay", "WRITING", "2026-12-18", 120, 4);
        seed(token).andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("DEMO_NEEDS_EMPTY_ACCOUNT"));
        mvc.perform(get("/api/demo").header("Authorization", bearer(token)))
                .andExpect(jsonPath("$.enabled").value(true)).andExpect(jsonPath("$.active").value(false));
        mvc.perform(post("/api/demo/seed")).andExpect(status().isUnauthorized());
    }
}
