import { OAuth2Client } from "google-auth-library";

const client = new OAuth2Client(process.env.CLIENT_ID);

// Verifies a Google ID token and returns a normalized profile
export const verifyGoogleIdToken = async (idToken) => {
  const ticket = await client.verifyIdToken({
    idToken,
    audience: process.env.CLIENT_ID,
  });
  const payload = ticket.getPayload();
  return {
    email: payload.email,
    emailVerified: payload.email_verified,
    firstName: payload.given_name,
    lastName: payload.family_name,
    picture: payload.picture,
    sub: payload.sub, // Google user id
  };
};