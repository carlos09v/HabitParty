package com.habitparty.adapters.in.web;

import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import com.habitparty.adapters.in.web.api.AuthApi;
import com.habitparty.infrastructure.security.AuthenticatedUser;
import com.habitparty.adapters.in.web.dtos.request.ForgotPasswordRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.GoogleSignInRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.RefreshTokenRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.ResetPasswordRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.SignInRequestDTO;
import com.habitparty.adapters.in.web.dtos.request.VerifyEmailRequestDTO;
import com.habitparty.adapters.in.web.dtos.response.SignInResponseDTO;
import com.habitparty.adapters.in.web.dtos.response.VerifyEmailResponseDTO;
import com.habitparty.application.usecases.auth.GoogleSignInUseCase;
import com.habitparty.application.usecases.auth.LogoutUseCase;
import com.habitparty.application.usecases.auth.RefreshTokenUseCase;
import com.habitparty.application.usecases.auth.RequestPasswordResetUseCase;
import com.habitparty.application.usecases.auth.ResetPasswordUseCase;
import com.habitparty.application.usecases.auth.SendEmailVerificationUseCase;
import com.habitparty.application.usecases.auth.SignInUseCase;
import com.habitparty.application.usecases.auth.VerifyEmailUseCase;

import lombok.RequiredArgsConstructor;

@RequiredArgsConstructor
@RestController
public class AuthController implements AuthApi {
    private final SignInUseCase signInUseCase;
    private final RefreshTokenUseCase refreshTokenUseCase;
    private final LogoutUseCase logoutUseCase;
    private final RequestPasswordResetUseCase requestPasswordResetUseCase;
    private final ResetPasswordUseCase resetPasswordUseCase;
    private final VerifyEmailUseCase verifyEmailUseCase;
    private final SendEmailVerificationUseCase sendEmailVerificationUseCase;
    private final GoogleSignInUseCase googleSignInUseCase;

    @Override
    public ResponseEntity<SignInResponseDTO> signIn(SignInRequestDTO dto) {
        var tokens = signInUseCase.execute(dto.email(), dto.password());
        return ResponseEntity.ok(SignInResponseDTO.fromDomain(tokens));
    }

    @Override
    public ResponseEntity<SignInResponseDTO> refresh(RefreshTokenRequestDTO dto) {
        var tokens = refreshTokenUseCase.execute(dto.refreshToken());
        return ResponseEntity.ok(SignInResponseDTO.fromDomain(tokens));
    }

    @Override
    public ResponseEntity<Void> logout(RefreshTokenRequestDTO dto) {
        UUID authenticatedUserId = resolveAuthenticatedUserId();
        String bearerToken = authenticatedUserId != null ? resolveCurrentBearerToken() : null;
        logoutUseCase.execute(dto.refreshToken(), authenticatedUserId, bearerToken);
        return ResponseEntity.noContent().build();
    }

    private UUID resolveAuthenticatedUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null
                && authentication.isAuthenticated()
                && authentication.getPrincipal() instanceof AuthenticatedUser authenticatedUser) {
            return authenticatedUser.id();
        }
        return null;
    }

    private String resolveCurrentBearerToken() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            String authHeader = attrs.getRequest().getHeader("Authorization");
            if (authHeader != null && authHeader.startsWith("Bearer ")) {
                String token = authHeader.substring(7).trim();
                return token.isEmpty() ? null : token;
            }
        }
        return null;
    }

    @Override
    public ResponseEntity<Void> forgotPassword(ForgotPasswordRequestDTO dto) {
        requestPasswordResetUseCase.execute(dto.email());
        return ResponseEntity.ok().build();
    }

    @Override
    public ResponseEntity<Void> resetPassword(ResetPasswordRequestDTO dto) {
        resetPasswordUseCase.execute(dto.token(), dto.password());
        return ResponseEntity.ok().build();
    }

    @Override
    public ResponseEntity<VerifyEmailResponseDTO> verifyEmail(VerifyEmailRequestDTO dto) {
        verifyEmailUseCase.execute(dto.token());
        return ResponseEntity.ok(new VerifyEmailResponseDTO(true));
    }

    @Override
    public ResponseEntity<Void> resendVerification(UUID userId) {
        sendEmailVerificationUseCase.executeByUserId(userId);
        return ResponseEntity.ok().build();
    }

    @Override
    public ResponseEntity<SignInResponseDTO> googleSignIn(GoogleSignInRequestDTO dto) {
        var tokens = googleSignInUseCase.execute(dto.code(), dto.timezone());
        return ResponseEntity.ok(SignInResponseDTO.fromDomain(tokens));
    }
}
