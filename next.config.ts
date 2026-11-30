import type { NextConfig } from "next";
import { serverEnv } from "./src/lib/env/server";

serverEnv();

const nextConfig: NextConfig = {};

export default nextConfig;
