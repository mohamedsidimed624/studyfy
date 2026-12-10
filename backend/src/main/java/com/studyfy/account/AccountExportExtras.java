package com.studyfy.account;

import java.util.Map;

/** Lets later modules (plan, check-ins, sessions) add their data to the export without changing this package. */
public interface AccountExportExtras {
    Map<String, Object> export(long userId);
}
