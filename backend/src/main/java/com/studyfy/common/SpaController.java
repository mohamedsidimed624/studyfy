package com.studyfy.common;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Serves the single-page app for client-side routes (/plan, /matters, …) when the frontend build is bundled
 * into the jar. Paths with a file extension and anything under /api are not matched.
 */
@Controller
public class SpaController {
    @GetMapping({"/{path:^(?!api$)[^\\.]*$}", "/{path:^(?!api$)[^\\.]*$}/**"})
    public String forward() {
        return "forward:/index.html";
    }
}
