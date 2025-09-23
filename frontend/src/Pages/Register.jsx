import axios from "axios";
import React, { useContext, useState, useEffect, useRef } from "react";
import { toast } from "react-toastify";
import { Context } from "../main";
import { Link, Navigate, useNavigate } from "react-router-dom";

const Register = () => {
  const { isAuthenticated, setIsAuthenticated } = useContext(Context);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [nic, setNic] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [password, setPassword] = useState("");
  const googleButtonRef = useRef(null);

  const navigateTo = useNavigate();

  const handleRegistration = async (e) => {
    e.preventDefault();
    try {
      await axios
        .post(
          "http://localhost:5000/api/v1/user/patient/register",
          { firstName, lastName, email, phone, nic, dob, gender, password },
          {
            withCredentials: true,
            headers: { "Content-Type": "application/json" },
          }
        )
        .then((res) => {
          toast.success(res.data.message);
          setIsAuthenticated(true);
          navigateTo("/");
          setFirstName("");
          setLastName("");
          setEmail("");
          setPhone("");
          setNic("");
          setDob("");
          setGender("");
          setPassword("");
        });
    } catch (error) {
      toast.error(error.response?.data?.message || "Registration failed");
    }
  };

  // Google Sign-Up (same backend login route; 409 => complete profile)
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
              "http://localhost:5000/api/v1/user/google/login",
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
              toast.info(
                msg || "Signed in with Google. Please complete your profile."
              );
              // Stay on this form so the user can complete missing fields
            } else {
              toast.error(msg || "Google sign-up failed");
            }
          }
        },
      });

      if (googleButtonRef.current) {
        window.google.accounts.id.renderButton(googleButtonRef.current, {
          theme: "filled_blue",
          size: "large",
          shape: "pill",
          text: "signup_with",
          logo_alignment: "left",
          width: 320,
        });
      }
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
      <div className="container form-component register-form">
        <h2>Sign Up</h2>
        <p>Please Sign Up To Continue</p>
        <p>
          Lorem ipsum dolor sit amet consectetur adipisicing elit. Placeat culpa
          voluptas expedita itaque ex, totam ad quod error?
        </p>
        <form onSubmit={handleRegistration}>
          <div>
            <input
              type="text"
              placeholder="First Name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
            />
            <input
              type="text"
              placeholder="Last Name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
            />
          </div>
          <div>
            <input
              type="text"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="number"
              placeholder="Mobile Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div>
            <input
              type="number"
              placeholder="NIC"
              value={nic}
              onChange={(e) => setNic(e.target.value)}
            />
            <input
              type={"date"}
              placeholder="Date of Birth"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
            />
          </div>
          <div>
            <select value={gender} onChange={(e) => setGender(e.target.value)}>
              <option value="">Select Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div
            style={{
              gap: "10px",
              justifyContent: "flex-end",
              flexDirection: "row",
            }}
          >
            <p style={{ marginBottom: 0 }}>Already Registered?</p>
            <Link
              to={"/login"}
              style={{ textDecoration: "none", color: "#271776ca" }}
            >
              Login Now
            </Link>
          </div>
          <div style={{ justifyContent: "center", alignItems: "center" }}>
            <button type="submit">Register</button>
          </div>
        </form>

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

        {/* Google Sign-Up - Highlighted card */}
        <div style={{ display: "flex", justifyContent: "center" }}>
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
              Sign up faster with Google
            </div>
            <div style={{ display: "inline-block" }}>
              <div ref={googleButtonRef} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Register;
