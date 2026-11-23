import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { OTP, generateSecret, verify } from "otplib";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("two_factor_enabled, two_factor_secret")
      .eq("user_id", user.id)
      .single();
    
    if (!userAuth?.two_factor_enabled) {
      // Generate new secret for setup
      const secret = generateSecret();
      const otp = new OTP();
      const otpauth = otp.generateURI({
        secret,
        issuer: "SSIH Platform",
        label: user.email || "user",
      });
      
      // Store secret temporarily (not enabled yet)
      await supabase
        .from("user_authorizations")
        .update({ two_factor_secret: secret })
        .eq("user_id", user.id);
      
      return NextResponse.json({ 
        enabled: false, 
        secret,
        otpauth,
        qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(otpauth)}`
      });
    }
    
    return NextResponse.json({ enabled: true });
    
  } catch (error) {
    console.error("2FA status error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { action, token, backupCode } = await req.json();
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("two_factor_enabled, two_factor_secret, two_factor_backup_codes")
      .eq("user_id", user.id)
      .single();
    
    if (!userAuth) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    
    if (action === "enable") {
      // Verify token and enable 2FA
      if (!token) {
        return NextResponse.json({ error: "Token required" }, { status: 400 });
      }
      
      const secret = userAuth.two_factor_secret;
      if (!secret) {
        return NextResponse.json({ error: "No secret found" }, { status: 400 });
      }
      
      const isValid = (await verify({ token, secret })).valid;
      if (!isValid) {
        return NextResponse.json({ error: "Invalid token" }, { status: 400 });
      }
      
      // Generate backup codes
      const backupCodes = Array.from({ length: 10 }, () => 
        Math.random().toString(36).substring(2, 8).toUpperCase()
      );
      
      await supabase
        .from("user_authorizations")
        .update({
          two_factor_enabled: true,
          two_factor_backup_codes: backupCodes,
        })
        .eq("user_id", user.id);
      
      return NextResponse.json({ success: true, backupCodes });
      
    } else if (action === "disable") {
      // Disable 2FA with token or backup code
      if (!token && !backupCode) {
        return NextResponse.json({ error: "Token or backup code required" }, { status: 400 });
      }
      
      let isValid = false;
      
      if (token && userAuth.two_factor_secret) {
        isValid = (await verify({ token, secret: userAuth.two_factor_secret })).valid;
      }
      
      if (!isValid && backupCode && userAuth.two_factor_backup_codes) {
        const codeIndex = userAuth.two_factor_backup_codes.indexOf(backupCode.toUpperCase());
        if (codeIndex >= 0) {
          isValid = true;
          // Remove used backup code
          const newCodes = [...userAuth.two_factor_backup_codes];
          newCodes.splice(codeIndex, 1);
          await supabase
            .from("user_authorizations")
            .update({ two_factor_backup_codes: newCodes })
            .eq("user_id", user.id);
        }
      }
      
      if (!isValid) {
        return NextResponse.json({ error: "Invalid token or backup code" }, { status: 400 });
      }
      
      await supabase
        .from("user_authorizations")
        .update({
          two_factor_enabled: false,
          two_factor_secret: null,
          two_factor_backup_codes: null,
        })
        .eq("user_id", user.id);
      
      return NextResponse.json({ success: true });
      
    } else if (action === "verify") {
      // Verify token for sensitive operations
      if (!token) {
        return NextResponse.json({ error: "Token required" }, { status: 400 });
      }
      
      const secret = userAuth.two_factor_secret;
      if (!secret) {
        return NextResponse.json({ error: "2FA not enabled" }, { status: 400 });
      }
      
      const isValid = (await verify({ token, secret })).valid;
      if (!isValid) {
        return NextResponse.json({ error: "Invalid token" }, { status: 400 });
      }
      
      return NextResponse.json({ success: true });
    }
    
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    
  } catch (error) {
    console.error("2FA action error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}