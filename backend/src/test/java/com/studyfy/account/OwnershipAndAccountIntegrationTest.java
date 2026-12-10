package com.studyfy.account;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.studyfy.support.ApiTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;

/** Invariants I12 (user A cannot read or modify B's data) and I13 (account deletion removes every row). */
class OwnershipAndAccountIntegrationTest extends ApiTestBase {
    @Autowired
    JdbcTemplate jdbc;

    private long create(String token, String path, String body) throws Exception {
        String json = mvc.perform(post(path).header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(json, "$.id")).longValue();
    }

    private static final String GOAL = """
            {"title":"Goal","horizon":"WEEK","importance":3}""";
    private static final String TASK = """
            {"title":"Read","type":"READING","importance":3,"estimateMin":30}""";

    @Test
    void usersCannotSeeOrChangeEachOthersData() throws Exception {
        String alice = registerAndGetToken();
        String bob = registerAndGetToken();
        long goal = create(alice, "/api/goals", GOAL);
        long task = create(alice, "/api/tasks", TASK);

        mvc.perform(get("/api/goals").header("Authorization", bearer(bob))).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/tasks").header("Authorization", bearer(bob))).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(put("/api/goals/" + goal).header("Authorization", bearer(bob))
                        .contentType(MediaType.APPLICATION_JSON).content(GOAL))
                .andExpect(status().isNotFound());
        mvc.perform(put("/api/tasks/" + task).header("Authorization", bearer(bob))
                        .contentType(MediaType.APPLICATION_JSON).content(TASK))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/api/tasks/" + task).header("Authorization", bearer(bob))).andExpect(status().isNotFound());
        mvc.perform(post("/api/tasks/" + task + "/split").header("Authorization", bearer(bob))
                        .contentType(MediaType.APPLICATION_JSON).content("""
                                {"steps":[{"title":"a"},{"title":"b"}]}"""))
                .andExpect(status().isNotFound());
        // Bob cannot attach his task to Alice's goal
        mvc.perform(post("/api/tasks").header("Authorization", bearer(bob)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Read","type":"READING","importance":3,"estimateMin":30,"goalId":%d}"""
                                .formatted(goal)))
                .andExpect(status().isNotFound());
        // Alice's data is untouched
        mvc.perform(get("/api/tasks").header("Authorization", bearer(alice))).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void exportContainsDataAndDeleteRemovesEverything() throws Exception {
        String token = registerAndGetToken();
        long goal = create(token, "/api/goals", GOAL);
        long task = create(token, "/api/tasks", TASK);
        mvc.perform(post("/api/tasks/" + task + "/split").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"steps":[{"title":"a"},{"title":"b"}]}""")).andExpect(status().isOk());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch("/api/profile")
                .header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                .content("{\"weeklyHours\":10}")).andExpect(status().isOk());

        String me = mvc.perform(get("/api/auth/me").header("Authorization", bearer(token)))
                .andReturn().getResponse().getContentAsString();
        long userId = ((Number) JsonPath.read(me, "$.id")).longValue();

        mvc.perform(get("/api/account/export").header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.user.id").value(userId))
                .andExpect(jsonPath("$.goals[0].id").value(goal))
                .andExpect(jsonPath("$.tasks.length()").value(3))
                .andExpect(jsonPath("$.profile.weeklyHours").value(10));

        mvc.perform(delete("/api/account").header("Authorization", bearer(token))).andExpect(status().isNoContent());

        for (String table : new String[] {"goal", "task", "student_profile"}) {
            Integer rows = jdbc.queryForObject("select count(*) from " + table + " where user_id = ?", Integer.class, userId);
            org.assertj.core.api.Assertions.assertThat(rows).as(table).isZero();
        }
        Integer users = jdbc.queryForObject("select count(*) from app_user where id = ?", Integer.class, userId);
        org.assertj.core.api.Assertions.assertThat(users).isZero();
        // the old token no longer works for data access
        mvc.perform(get("/api/auth/me").header("Authorization", bearer(token))).andExpect(status().isUnauthorized());
    }
}
