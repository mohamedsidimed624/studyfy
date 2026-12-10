package com.studyfy.review;

import com.studyfy.account.AccountExportExtras;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/** Adds the student's answers to weekly-review suggestions to the account export. */
@Component
public class ReviewExport implements AccountExportExtras {
    private final ReviewDecisionRepository decisions;

    public ReviewExport(ReviewDecisionRepository decisions) {
        this.decisions = decisions;
    }

    @Override
    public Map<String, Object> export(long userId) {
        return Map.of("reviewDecisions", decisions.findByUserIdOrderByIdAsc(userId).stream().map(d -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("kind", d.getKind());
            m.put("from", d.getFromValue());
            m.put("to", d.getToValue());
            m.put("decision", d.getDecision());
            m.put("decidedOn", d.getDecidedOn());
            return m;
        }).toList());
    }
}
