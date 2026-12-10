package com.studyfy.plan;

import com.studyfy.account.AccountExportExtras;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Adds every stored plan version and its blocks to the account export. */
@Component
public class PlanExport implements AccountExportExtras {
    private final PlanRunRepository runs;
    private final PlanBlockRepository blocks;

    public PlanExport(PlanRunRepository runs, PlanBlockRepository blocks) {
        this.runs = runs;
        this.blocks = blocks;
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, Object> export(long userId) {
        Map<Long, List<PlanBlock>> byRun = blocks.findByUserIdOrderByPlanVersionAscPositionAsc(userId).stream()
                .collect(Collectors.groupingBy(PlanBlock::getPlanRunId));
        List<Map<String, Object>> plans = runs.findByUserIdAndStateOrderByVersionAsc(userId, PlanRun.ACTIVE).stream().map(run -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("version", run.getVersion());
            m.put("createdAt", run.getCreatedAt());
            m.put("startDate", run.getStartDate());
            m.put("verdict", run.getVerdict());
            m.put("blocks", byRun.getOrDefault(run.getId(), List.of()).stream().map(b -> {
                Map<String, Object> bm = new LinkedHashMap<>();
                bm.put("date", b.getDate());
                bm.put("start", b.getStart());
                bm.put("end", b.getEnd());
                bm.put("title", b.getTitle());
                bm.put("kind", b.getKind());
                bm.put("status", b.getStatus());
                return bm;
            }).toList());
            return m;
        }).toList();
        return Map.of("plans", plans);
    }
}
