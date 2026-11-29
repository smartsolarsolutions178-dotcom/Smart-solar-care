import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { getPartnerById } from '../db/partners.ts';
import { getOrCreateUser, type UserRole } from '../db/users.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import { isAppSessionToken, verifySessionToken } from '../lib/passcodeAuth.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  userRecord?: {
    id: number;
    uid: string;
    email: string;
    displayName: string | null;
    role: string;
  };
  userRole?: UserRole;
  partnerId?: number | null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.split('Bearer ')[1];

  if (isAppSessionToken(token)) {
    const payload = verifySessionToken(token);
    if (!payload) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }

    try {
      if (payload.role === 'partner') {
        if (!payload.partnerId) {
          return res.status(403).json({ error: 'Partner profile missing.' });
        }
        const partner = await getPartnerById(payload.partnerId);
        if (!partner || !partner.isActive) {
          return res.status(403).json({
            error: 'Your Service Partner account is currently inactive.',
          });
        }
      }

      req.userRecord = {
        id: 0,
        uid: payload.sub,
        email: payload.email,
        displayName: payload.name,
        role: payload.role,
      };
      req.userRole = payload.role;
      req.partnerId = payload.partnerId;
      return next();
    } catch (error) {
      console.error('Error validating passcode session:', error);
      return res.status(500).json({ error: 'Authentication verification failed.' });
    }
  }

  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;

    const email = decodedToken.email || 'customer@smartsolarsolution.local';
    const { user, partnerId } = await getOrCreateUser(
      decodedToken.uid,
      email,
      decodedToken.name || null,
    );

    req.userRecord = user;
    req.userRole = user.role as UserRole;
    req.partnerId = partnerId;
    return next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  if (req.userRole !== 'admin') {
    return res
      .status(403)
      .json({ error: 'Forbidden: Admin privileges required.' });
  }
  return next();
};

export const requirePartnerOrAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  if (req.userRole !== 'partner' && req.userRole !== 'admin') {
    return res.status(403).json({
      error:
        'Forbidden: Registered Service Partner or Admin account required.',
    });
  }
  return next();
};
