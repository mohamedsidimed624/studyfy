package com.studyfy.auth;

import com.studyfy.auth.AuthDtos.AuthResponse;
import com.studyfy.auth.AuthDtos.UserDto;
import com.studyfy.common.ApiException;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private final AppUserRepository users;
    private final PasswordEncoder passwords;
    private final JwtService jwt;
    /** Used when the email is unknown so login takes similar time either way. */
    private final String dummyHash;

    public AuthService(AppUserRepository users, PasswordEncoder passwords, JwtService jwt) {
        this.users = users;
        this.passwords = passwords;
        this.jwt = jwt;
        this.dummyHash = passwords.encode("timing-equaliser-not-a-password");
    }

    static String normaliseEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    @Transactional
    public AuthResponse register(String email, String password, String displayName) {
        String normalised = normaliseEmail(email);
        if (users.existsByEmail(normalised)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_TAKEN", "An account with this email already exists.");
        }
        String name = displayName == null || displayName.isBlank() ? null : displayName.trim();
        AppUser user = users.save(new AppUser(normalised, passwords.encode(password), name, false));
        return new AuthResponse(jwt.issue(user), UserDto.from(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(String email, String password) {
        var user = users.findByEmail(normaliseEmail(email));
        boolean ok = passwords.matches(password, user.map(AppUser::getPasswordHash).orElse(dummyHash));
        if (user.isEmpty() || !ok) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Email or password is incorrect.");
        }
        return new AuthResponse(jwt.issue(user.get()), UserDto.from(user.get()));
    }

    @Transactional(readOnly = true)
    public UserDto me(long userId) {
        return users.findById(userId)
                .map(UserDto::from)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Please sign in again."));
    }
}
