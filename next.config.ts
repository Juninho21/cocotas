import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /**
   * firebase-admin traz dependências nativas/CommonJS (gRPC, protobufjs) que não
   * sobrevivem ao empacotamento: melhor deixar o Node carregar direto.
   *
   * O `jose` NÃO entra aqui de propósito: ele é ESM puro e, externalizado, seria
   * carregado com require() em runtime (ERR_REQUIRE_ESM). Empacotado no build,
   * funciona — é assim que lib/verify-id-token.ts valida o ID token.
   */
  serverExternalPackages: ["firebase-admin"],
};

export default nextConfig;
