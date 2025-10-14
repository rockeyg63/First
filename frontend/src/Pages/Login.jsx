import axios from "axios";
import React, { useContext, useState, useEffect, useRef } from "react";
import { toast } from "react-toastify";
import { Context } from "../main";
import { Link, useNavigate, Navigate } from "react-router-dom";

const Login = () => {
  const { isAuthenticated, setIsAuthenticated } = useContext(Context);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const googleButtonRef = useRef(null);

  const navigateTo = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      await axios
        .post(
          "http://localhost:5001/api/v1/user/login",
          { email, password, confirmPassword, role: "Patient" },
          {
            withCredentials: true,
            headers: { "Content-Type": "application/json" },
          }
        )
        .then((res) => {
          toast.success(res.data.message);
          setIsAuthenticated(true);
          navigateTo("/");
          setEmail("");
          setPassword("");
          setConfirmPassword("");
        });
    } catch (error) {
      toast.error(error.response?.data?.message || "Login failed");
    }
  };

  // Google Sign-In
  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    const initGoogle = () => {
      /* global google */
      if (!window.google?.accounts?.id) return;

      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async (response) => {
          const idToken = response.credential;
          try {
            const res = await axios.post(
              "http://localhost:5001/api/v1/user/google/login",
              { idToken, role: "Patient" },
              {
                withCredentials: true,
                headers: { "Content-Type": "application/json" },
              }
            );
            toast.success(res.data.message);
            setIsAuthenticated(true);
            navigateTo("/");
          } catch (error) {
            const status = error.response?.status;
            const msg = error.response?.data?.message;
            if (status === 409) {
              // Backend could not auto-create due to required fields; route to Register
              toast.info(msg || "Please complete your profile to continue.");
              navigateTo("/register");
            } else {
              toast.error(msg || "Google login failed");
            }
          }
        },
      });

      if (googleButtonRef.current) {
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          theme: "filled_blue",
          size: "large",
          shape: "pill",
          text: "signin_with",
          logo_alignment: "left",
          width: 320,
        });
      }

      // Optional one-tap
      window.google.accounts.id.prompt();
    };

    if (window.google?.accounts?.id) {
      initGoogle();
    } else {
      const interval = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(interval);
          initGoogle();
        }
      }, 300);
      return () => clearInterval(interval);
    }
  }, [setIsAuthenticated, navigateTo]);

  if (isAuthenticated) {
    return <Navigate to={"/"} />;
  }

  return (
    <>
      <div className="container form-component login-form">
        <h2>Sign In</h2>
        <p>Please Login To Continue</p>
        <p>
          Lorem ipsum dolor sit amet consectetur adipisicing elit. Placeat culpa
          voluptas expedita itaque ex, totam ad quod error?
        </p>

        {/* Google Sign-In - Highlighted card (now above the form) */}
        <div
          style={{ display: "flex", justifyContent: "center", marginTop: 8 }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 460,
              borderRadius: 16,
              border: "1px solid #E7ECFF",
              background:
                "linear-gradient(135deg, #ffffff 0%, #F6F8FF 40%, #EEF2FF 100%)",
              boxShadow: "0 6px 22px rgba(39, 23, 118, 0.10)",
              padding: 16,
              textAlign: "center",
            }}
          >
            <div
              style={{
                fontWeight: 700,
                color: "#271776",
                marginBottom: 10,
                letterSpacing: 0.2,
              }}
            >
              Continue with Google
            </div>
            <div style={{ display: "inline-block" }}>
              <div ref={googleButtonRef} />
            </div>
          </div>
        </div>

        {/* Divider */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            margin: "24px 0 16px",
            color: "#8A8A8A",
            fontWeight: 600,
          }}
        >
          <div style={{ flex: 1, height: 1, background: "#E9E9F2" }} />
          <span>OR</span>
          <div style={{ flex: 1, height: 1, background: "#E9E9F2" }} />
        </div>

        <form onSubmit={handleLogin}>
          <input
            type="text"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <input
            type="password"
            placeholder="Confirm Password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
          <div
            style={{
              gap: "10px",
              justifyContent: "flex-end",
              flexDirection: "row",
            }}
          >
            <p style={{ marginBottom: 0 }}>Not Registered?</p>
            <Link
              to={"/register"}
              style={{ textDecoration: "none", color: "#271776ca" }}
            >
              Register Now
            </Link>
          </div>
          <div style={{ justifyContent: "center", alignItems: "center" }}>
            <button type="submit">Login</button>
          </div>
        </form>
      </div>
    </>
  );
};

export default Login;
