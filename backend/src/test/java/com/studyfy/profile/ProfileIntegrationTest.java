package com.studyfy.profile;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.studyfy.support.ApiTestBase;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class ProfileIntegrationTest extends ApiTestBase {

    @Test
    void newUserGetsEmptySelfReportedProfile() throws Exception {
        String token = registerAndGetToken();
        mvc.perform(get("/api/profile").header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.onboardingCompleted").value(false))
                .andExpect(jsonPath("$.consentData").value(false))
                .andExpect(jsonPath("$.source").value("SELF_REPORTED"))
                .andExpect(jsonPath("$.studyDays.length()").value(0));
    }

    @Test
    void partialSavesAccumulate() throws Exception {
        String token = registerAndGetToken();
        mvc.perform(patch("/api/profile").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"studyLevel":"Undergraduate","weeklyHours":15,"consentData":true}"""))
                .andExpect(status().isOk());
        mvc.perform(patch("/api/profile").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"studyDays":["MONDAY","TUESDAY","WEDNESDAY"],"restDays":["SUNDAY"],
                                 "maxMinutesPerDay":180,"noStudyAfter":"21:00","obstacles":["TOO_BIG","START_LATE"],
                                 "preferredTime":"MORNING","timezone":"Europe/Paris","onboardingCompleted":true}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.studyLevel").value("Undergraduate"))
                .andExpect(jsonPath("$.weeklyHours").value(15))
                .andExpect(jsonPath("$.consentData").value(true))
                .andExpect(jsonPath("$.studyDays[2]").value("WEDNESDAY"))
                .andExpect(jsonPath("$.restDays[0]").value("SUNDAY"))
                .andExpect(jsonPath("$.noStudyAfter").value("21:00:00"))
                .andExpect(jsonPath("$.obstacles.length()").value(2))
                .andExpect(jsonPath("$.timezone").value("Europe/Paris"))
                .andExpect(jsonPath("$.onboardingCompleted").value(true));
    }

    @Test
    void daysAreReturnedInWeekOrderWhateverTheInputOrder() throws Exception {
        String token = registerAndGetToken();
        mvc.perform(patch("/api/profile").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"studyDays":["FRIDAY","MONDAY","MONDAY"],"restDays":["SUNDAY","SATURDAY"]}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.studyDays.length()").value(2))
                .andExpect(jsonPath("$.studyDays[0]").value("MONDAY"))
                .andExpect(jsonPath("$.restDays[0]").value("SATURDAY"))
                .andExpect(jsonPath("$.restDays[1]").value("SUNDAY"));
    }

    @Test
    void rejectsOutOfRangeAndConflicts() throws Exception {
        String token = registerAndGetToken();
        mvc.perform(patch("/api/profile").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"maxMinutesPerDay":5,"obstacles":["TOO_BIG","START_LATE","OVERCOMMIT"]}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.fieldErrors.length()").value(2));
        mvc.perform(patch("/api/profile").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"studyDays":["SUNDAY","MONDAY"],"restDays":["SUNDAY"]}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("REST_DAY_CONFLICT"));
        mvc.perform(patch("/api/profile").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"timezone":"Mars/Olympus"}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_TIMEZONE"));
        mvc.perform(patch("/api/profile").header("Authorization", bearer(token)).contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"preferredTime":"MIDNIGHT"}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("MALFORMED_REQUEST"));
    }
}
