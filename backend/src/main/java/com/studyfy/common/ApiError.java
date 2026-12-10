package com.studyfy.common;

import java.time.Instant;
import java.util.List;

/** Uniform error body for every failed API call. Never contains stack traces or internals. */
public record ApiError(int status, String error, String message, List<FieldError> fieldErrors, Instant timestamp) {

    public record FieldError(String field, String message) {}

    public static ApiError of(int status, String error, String message) {
        return new ApiError(status, error, message, List.of(), Instant.now());
    }
}
