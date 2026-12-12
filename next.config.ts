import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /**
   * firebase-admin (e o jwks-rsa que ele usa para validar ID token) precisa ser
   * carregado pelo Node, não empacotado pelo Turbopack: o jwks-rsa é CommonJS e
   * faz require() do jose, que é ESM puro. Empacotado, o require estoura
   * (ERR_REQUIRE_ESM) e toda rota de API quebra em runtime.
   */
  serverExternalPackages: ["firebase-admin", "jwks-rsa", "jose"],
};

export default nextConfig;
