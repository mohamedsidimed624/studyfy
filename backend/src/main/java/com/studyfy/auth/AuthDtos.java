package com.studyfy.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") @Size(max = 254) String email,
            @NotBlank(message = "Password is required")
                    @Size(min = 8, max = 72, message = "Password must be 8 to 72 characters")
                    String password,
            @Size(max = 80, message = "Name must be at most 80 characters") String displayName) {}

    public record LoginRequest(
            @NotBlank(message = "Email is required") @Email(message = "Enter a valid email") String email,
            @NotBlank(message = "Password is required") String password) {}

    public record UserDto(long id, String email, String displayName, boolean demo) {
        static UserDto from(AppUser u) {
            return new UserDto(u.getId(), u.getEmail(), u.getDisplayName(), u.isDemo());
        }
    }

    public record AuthResponse(String token, UserDto user) {}
}
