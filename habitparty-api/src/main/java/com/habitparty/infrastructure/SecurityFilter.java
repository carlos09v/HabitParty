package com.habitparty.infrastructure;

import java.io.IOException;
import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.lang.Nullable;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.habitparty.application.ports.TokenPort;
import com.habitparty.application.ports.UserAuthStatePort;
import com.habitparty.infrastructure.security.AuthenticatedUser;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class SecurityFilter extends OncePerRequestFilter {
  private final TokenPort tokenPort;
  private final UserAuthStatePort userAuthStatePort;

  public SecurityFilter(TokenPort tokenPort) {
    this(tokenPort, null);
  }

  @Autowired
  public SecurityFilter(TokenPort tokenPort, @Nullable UserAuthStatePort userAuthStatePort) {
    this.tokenPort = tokenPort;
    this.userAuthStatePort = userAuthStatePort;
  }

  @Override
  protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
      throws ServletException, IOException {

    var token = this.recoverToken(request);

    if (token != null) {
      var payloadOpt = tokenPort.validateToken(token);

      if (payloadOpt.isPresent()) {
        var payload = payloadOpt.get();
        String effectiveRole = payload.role();
        boolean validSession = true;

        if (userAuthStatePort != null) {
          var authStateOpt = userAuthStatePort.findAuthState(payload.userId());
          if (authStateOpt.isEmpty()) {
            validSession = false;
          } else {
            var state = authStateOpt.get();
            if (state.tokenVersion() != payload.tokenVersion()) {
              validSession = false;
            } else {
              effectiveRole = state.role();
            }
          }
        }

        if (validSession) {
          var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + effectiveRole));
          var authUser = new AuthenticatedUser(payload.userId(), effectiveRole);

          var authentication = new UsernamePasswordAuthenticationToken(authUser, null, authorities);
          SecurityContextHolder.getContext().setAuthentication(authentication);
        }
      }
    }

    // Continua o fluxo da requisição
    filterChain.doFilter(request, response);
  }

  private String recoverToken(HttpServletRequest request) {
    var authHeader = request.getHeader("Authorization");
    if (authHeader == null || !authHeader.startsWith("Bearer ")) {
      return null;
    }
    String token = authHeader.substring(7).trim();
    return token.isEmpty() ? null : token;
  }
}
