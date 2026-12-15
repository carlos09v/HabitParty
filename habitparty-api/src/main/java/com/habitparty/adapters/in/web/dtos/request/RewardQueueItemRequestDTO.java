package com.habitparty.adapters.in.web.dtos.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Size;

public record RewardQueueItemRequestDTO(
    @Schema(description = "Título do item na fila (ex.: nome do jogo, vídeo ou episódio)")
    @Size(max = 120, message = "O título deve ter no máximo 120 caracteres.")
    String title,

    @Schema(description = "Link opcional (http:// ou https://) para abrir diretamente")
    @Size(max = 500, message = "A URL deve ter no máximo 500 caracteres.")
    String url,

    @Schema(description = "Indica se o item da fila foi concluído")
    Boolean completed,

    @Schema(description = "Indica se o tempo de foco gasto com este item deve ser acumulado")
    Boolean trackTime
) {
  public RewardQueueItemRequestDTO(String title, String url, Boolean completed) {
    this(title, url, completed, null);
  }
}
