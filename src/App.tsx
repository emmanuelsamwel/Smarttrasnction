import React, { useEffect, useState } from 'react';
import { auth, db } from '@/lib/firebase';
import { 
  onAuthStateChanged, 
  signOut, 
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { collection, query, where, onSnapshot, doc, setDoc, getDoc, getDocs } from 'firebase/firestore';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LogOut, Wallet, LayoutDashboard, List, Mail, Lock, User as UserIcon, Loader2, Phone, CheckCircle2, Settings, Globe } from 'lucide-react';
import { Transaction, UserProfile } from './types';
import Dashboard from '@/components/Dashboard';
import TransactionList from '@/components/TransactionList';
import SMSInput from '@/components/SMSInput';
import { translations, Language } from '@/lib/translations';
import { 
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const COUNTRIES = [
  { name: 'Tanzania', code: '+255', flag: '🇹🇿', lang: 'Swahili' },
  { name: 'Kenya', code: '+254', flag: '🇰🇪', lang: 'English' },
  { name: 'Uganda', code: '+256', flag: '🇺🇬', lang: 'English' },
  { name: 'Rwanda', code: '+250', flag: '🇷🇼', lang: 'Kinyarwanda' },
  { name: 'Burundi', code: '+257', flag: '🇧🇮', lang: 'Kirundi' },
  { name: 'USA', code: '+1', flag: '🇺🇸', lang: 'English' },
  { name: 'UK', code: '+44', flag: '🇬🇧', lang: 'English' },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  
  // Auth Form State
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  
  // OTP State
  const [otp, setOtp] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isPhoneVerified, setIsPhoneVerified] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [otpLoading, setOtpLoading] = useState(false);

  // Settings State
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES[0]);
  const [language, setLanguage] = useState<Language>('English');

  const t = translations[language];

  useEffect(() => {
    const timeout = setTimeout(() => {
      setLoading(false);
    }, 5000);

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        setUser(user);
        if (user) {
          const profileRef = doc(db, 'users', user.uid);
          try {
            const profileSnap = await getDoc(profileRef);
            if (profileSnap.exists()) {
              setProfile(profileSnap.data() as UserProfile);
            } else {
              const newProfile: UserProfile = {
                uid: user.uid,
                email: user.email || '',
                displayName: user.displayName || name || '',
                currency: 'TZS',
                phone: user.phoneNumber || phone || ''
              };
              await setDoc(profileRef, newProfile);
              setProfile(newProfile);
            }
          } catch (e) {
            console.error("Profile error:", e);
          }

          const q = query(
            collection(db, 'transactions'),
            where('userId', '==', user.uid)
          );
          
          const unsubTransactions = onSnapshot(q, (snapshot) => {
            const txs = snapshot.docs
              .map(doc => ({ id: doc.id, ...doc.data() } as Transaction))
              .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
            setTransactions(txs);
          }, (error) => {
            console.error("Firestore error:", error);
          });

          return () => unsubTransactions();
        } else {
          setTransactions([]);
          setProfile(null);
        }
      } catch (error) {
        console.error("Auth state error:", error);
      } finally {
        setLoading(false);
        clearTimeout(timeout);
      }
    });

    return () => {
      unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  const setupRecaptcha = () => {
    try {
      if (!(window as any).recaptchaVerifier) {
        const container = document.getElementById('recaptcha-container');
        if (!container) {
          console.error("reCAPTCHA container not found in DOM");
          return false;
        }
        
        (window as any).recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
          'size': 'invisible',
          'callback': () => {
            console.log("reCAPTCHA solved");
          }
        });
      }
      return true;
    } catch (error) {
      console.error("reCAPTCHA Init Error:", error);
      return false;
    }
  };

  const handleSendOTP = async () => {
    if (!phone) {
      toast.error("Please enter a phone number first");
      return;
    }

    // Handle local phone numbers (using selected country code)
    let formattedPhone = phone.trim();
    if (!formattedPhone.startsWith('+')) {
      // Since we strip leading zero in the input, we just prepend the selected country code
      formattedPhone = selectedCountry.code + formattedPhone;
    }

    setOtpLoading(true);
    try {
      const isReady = setupRecaptcha();
      if (!isReady) {
        toast.error("Failed to initialize security check. Please refresh.");
        setOtpLoading(false);
        return;
      }

      const appVerifier = (window as any).recaptchaVerifier;
      const confirmation = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
      setConfirmationResult(confirmation);
      setIsOtpSent(true);
      toast.success("OTP sent to " + formattedPhone);
    } catch (error: any) {
      console.error("OTP Error:", error);
      let message = "Failed to send OTP";
      if (error.code === 'auth/invalid-phone-number') message = "Invalid phone number format";
      if (error.code === 'auth/too-many-requests') message = "Too many requests. Try again later.";
      if (error.code === 'auth/captcha-check-failed') message = "reCAPTCHA check failed";
      
      toast.error(message);
      
      if ((window as any).recaptchaVerifier) {
        try {
          (window as any).recaptchaVerifier.clear();
        } catch (e) {}
        (window as any).recaptchaVerifier = null;
      }
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp || !confirmationResult) return;

    setOtpLoading(true);
    try {
      await confirmationResult.confirm(otp);
      setIsPhoneVerified(true);
      toast.success("Phone number verified!");
      
      // If we are in login mode, this will trigger onAuthStateChanged
      // If we are in signup mode, we stay here to finish email/pass signup
    } catch (error: any) {
      console.error("Verify Error:", error);
      toast.error("Invalid OTP code");
    } finally {
      setOtpLoading(false);
    }
  };

  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, label: '', color: 'bg-neutral-200', text: 'text-neutral-400' };
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[a-z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[!@#$%^&*(),.?":{}|<>]/.test(pass)) score++;

    if (score <= 2) return { score, label: 'Weak', color: 'bg-rose-500', text: 'text-rose-500' };
    if (score <= 4) return { score, label: 'Medium', color: 'bg-amber-500', text: 'text-amber-500' };
    return { score, label: 'Strong', color: 'bg-emerald-500', text: 'text-emerald-500' };
  };

  const validatePassword = (pass: string) => {
    const minLength = 8;
    const hasUpperCase = /[A-Z]/.test(pass);
    const hasLowerCase = /[a-z]/.test(pass);
    const hasNumber = /[0-9]/.test(pass);
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(pass);

    if (pass.length < minLength) return "Password must be at least 8 characters long";
    if (!hasUpperCase) return "Password must contain at least one uppercase letter";
    if (!hasLowerCase) return "Password must contain at least one lowercase letter";
    if (!hasNumber) return "Password must contain at least one number";
    if (!hasSpecialChar) return "Password must contain at least one special character";
    return null;
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (isSignUp) {
      if (!email || !password || !name || !phone) {
        toast.error("Please fill in all fields");
        return;
      }
      
      if (!isPhoneVerified) {
        toast.error("Please verify your phone number with OTP first");
        return;
      }
      
      const passwordError = validatePassword(password);
      if (passwordError) {
        toast.error(passwordError);
        return;
      }

      setAuthLoading(true);
      try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCredential.user, { displayName: name });
        
        const profileRef = doc(db, 'users', userCredential.user.uid);
        await setDoc(profileRef, {
          uid: userCredential.user.uid,
          email: email,
          displayName: name,
          phone: phone,
          currency: 'TZS'
        }, { merge: true });

        toast.success("Account created successfully");
      } catch (error: any) {
        console.error("Signup error:", error);
        let message = "Signup failed";
        if (error.code === 'auth/email-already-in-use') message = "Email already in use";
        toast.error(message);
      } finally {
        setAuthLoading(false);
      }
    } else {
      // Login Mode: Phone + Password + OTP
      if (!phone || !password || !otp) {
        toast.error("Please enter phone, password, and OTP");
        return;
      }

      if (!isPhoneVerified) {
        toast.error("Please verify OTP first");
        return;
      }

      setAuthLoading(true);
      try {
        // Step 1: Find the email associated with this phone number in Firestore
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where('phone', '==', phone));
        const querySnapshot = await getDocs(q);

        if (querySnapshot.empty) {
          toast.error("No account found with this phone number");
          setAuthLoading(false);
          return;
        }

        const userDoc = querySnapshot.docs[0].data();
        const userEmail = userDoc.email;

        // Step 2: Sign in with the retrieved email and provided password
        await signInWithEmailAndPassword(auth, userEmail, password);
        toast.success("Logged in successfully");
      } catch (error: any) {
        console.error("Login error:", error);
        let message = "Login failed";
        if (error.code === 'auth/invalid-credential') message = "Invalid password";
        toast.error(message);
      } finally {
        setAuthLoading(false);
      }
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast.success("Logged out successfully");
    } catch (error) {
      toast.error("Logout failed");
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      toast.success("Signed in with Google successfully");
    } catch (error: any) {
      console.error("Google sign-in error:", error);
      toast.error("Google sign-in failed");
    } finally {
      setAuthLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-50">
        <div className="animate-pulse text-neutral-400">{t.loading}</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-neutral-50 p-4">
        <div className="absolute top-4 right-4">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full bg-white shadow-sm">
                <Settings className="h-5 w-5 text-neutral-600" />
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>App Settings</DialogTitle>
                <DialogDescription>
                  Change your country and language preferences.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Country</Label>
                  <Select 
                    value={selectedCountry.code} 
                    onValueChange={(val) => {
                      const country = COUNTRIES.find(c => c.code === val);
                      if (country) setSelectedCountry(country);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Country" />
                    </SelectTrigger>
                    <SelectContent>
                      {COUNTRIES.map((c) => (
                        <SelectItem key={c.code} value={c.code}>
                          <span className="mr-2">{c.flag}</span>
                          {c.name} ({c.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Language</Label>
                  <Select value={language} onValueChange={setLanguage}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Language" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="English">English</SelectItem>
                      <SelectItem value="Swahili">Swahili</SelectItem>
                      <SelectItem value="French">French</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="w-full max-w-md border-none shadow-xl">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-900 text-white">
              <Wallet className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl font-bold tracking-tight">{t.title}</CardTitle>
            <CardDescription>
              {isSignUp ? t.dontHave.split('?')[1].trim() : t.alreadyHave.split('?')[1].trim()}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleAuth} className="space-y-4">
              {isSignUp && (
                <div className="space-y-2">
                  <Label htmlFor="name">{t.fullName}</Label>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
                    <Input 
                      id="name" 
                      placeholder="John Doe" 
                      className="pl-10" 
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required={isSignUp}
                    />
                  </div>
                </div>
              )}
              
              {isSignUp && (
                <div className="space-y-2">
                  <Label htmlFor="email">{t.email}</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
                    <Input 
                      id="email" 
                      type="email" 
                      placeholder="name@example.com" 
                      className="pl-10" 
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="phone">{t.phone} ({selectedCountry.name} {selectedCountry.code})</Label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
                    <Input 
                      id="phone" 
                      type="tel" 
                      placeholder="7..." 
                      className="pl-10" 
                      value={phone}
                      onChange={(e) => {
                        let val = e.target.value;
                        // Strip leading zero if present
                        if (val.startsWith('0')) {
                          val = val.substring(1);
                        }
                        setPhone(val);
                      }}
                      required
                      disabled={isPhoneVerified}
                    />
                    {isPhoneVerified && (
                      <CheckCircle2 className="absolute right-3 top-3 h-4 w-4 text-emerald-500" />
                    )}
                  </div>
                  {!isPhoneVerified && (
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={handleSendOTP}
                      disabled={otpLoading || !phone}
                    >
                      {otpLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : (isOtpSent ? t.resend : t.sendOtp)}
                    </Button>
                  )}
                </div>
                {!isPhoneVerified && (
                  <p className="text-[10px] text-neutral-500 mt-1">
                    {t.otpHint}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">{t.password}</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
                  <Input 
                    id="password" 
                    type={showPassword ? "text" : "password"} 
                    placeholder="••••••••" 
                    className="pl-10 pr-10" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-neutral-400 hover:text-neutral-600"
                  >
                    {showPassword ? (
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.88 9.88L14.12 14.12"/><path d="M2 2l20 20"/><path d="M10.37 4.37a9 9 0 0 1 8.7 5.03"/><path d="M22 12a9 9 0 0 1-1.5 4.5"/><path d="M14.5 14.5a3 3 0 0 1-4.12-4.12"/><path d="M4.93 4.93A9 9 0 0 0 2 12a9 9 0 0 0 18 0 9 9 0 0 0-1.5-4.5"/></svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                    )}
                  </button>
                </div>
                {isSignUp && password && (
                  <div className="mt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-medium">
                      <span className={getPasswordStrength(password).text}>
                        {t.passwordStrength}: {t[getPasswordStrength(password).label.toLowerCase() as keyof typeof t]}
                      </span>
                      <span className="text-neutral-400">{getPasswordStrength(password).score}/5</span>
                    </div>
                    <div className="flex h-1 gap-1 overflow-hidden rounded-full bg-neutral-100">
                      {[1, 2, 3, 4, 5].map((step) => (
                        <div
                          key={step}
                          className={`h-full flex-1 transition-all duration-300 ${
                            step <= getPasswordStrength(password).score
                              ? getPasswordStrength(password).color
                              : 'bg-transparent'
                          }`}
                        />
                      ))}
                    </div>
                    {getPasswordStrength(password).score < 5 && (
                      <p className="text-[10px] text-neutral-500 leading-tight">
                        {t.tipPassword}
                      </p>
                    )}
                  </div>
                )}
                {isSignUp && !password && (
                  <p className="text-[10px] text-neutral-500 mt-1">
                    {t.mustBe}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="otp">{t.otp}</Label>
                <div className="flex gap-2">
                  <Input 
                    id="otp" 
                    placeholder="123456" 
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    disabled={!isOtpSent || isPhoneVerified}
                  />
                  <Button 
                    type="button" 
                    onClick={handleVerifyOTP}
                    disabled={otpLoading || !otp || !isOtpSent || isPhoneVerified}
                  >
                    {otpLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t.verify}
                  </Button>
                </div>
                {!isOtpSent && !isPhoneVerified && (
                  <p className="text-[10px] text-neutral-500">
                    {t.otpClick}
                  </p>
                )}
              </div>
              <Button type="submit" className="w-full py-6" disabled={authLoading || (isSignUp && !isPhoneVerified)}>
                {authLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : (isSignUp ? t.createAccount : t.signIn)}
              </Button>
            </form>

            <div className="relative my-4">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-neutral-200"></span>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-neutral-500">Or continue with</span>
              </div>
            </div>

            <Button 
              variant="outline" 
              className="w-full py-6 flex items-center gap-2" 
              onClick={handleGoogleSignIn}
              disabled={authLoading}
            >
              {authLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <svg className="h-5 w-5" viewBox="0 0 24 24">
                    <path
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      fill="#4285F4"
                    />
                    <path
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      fill="#34A853"
                    />
                    <path
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                      fill="#FBBC05"
                    />
                    <path
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                      fill="#EA4335"
                    />
                  </svg>
                  {t.googleSignIn}
                </>
              )}
            </Button>

            <div id="recaptcha-container"></div>
          </CardContent>
          <CardFooter className="flex justify-center">
            <button 
              onClick={() => {
                setIsSignUp(!isSignUp);
                setIsOtpSent(false);
                setIsPhoneVerified(false);
                setOtp('');
              }}
              className="text-sm text-neutral-600 hover:underline"
            >
              {isSignUp ? t.alreadyHave : t.dontHave}
            </button>
          </CardFooter>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-neutral-50 pb-20 md:pb-0">
      <header className="sticky top-0 z-10 border-b bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 md:px-6">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white">
              <Wallet className="h-4 w-4" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">SmartMonitor</h1>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden text-right md:block">
              <p className="text-sm font-medium">{user.displayName || profile?.displayName}</p>
              <p className="text-xs text-neutral-500">{user.email}</p>
            </div>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full">
                  <Settings className="h-5 w-5" />
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t.settings}</DialogTitle>
                  <DialogDescription>
                    {t.changePrefs}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>{t.country}</Label>
                    <Select 
                      value={selectedCountry.code} 
                      onValueChange={(val) => {
                        const country = COUNTRIES.find(c => c.code === val);
                        if (country) setSelectedCountry(country);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select Country" />
                      </SelectTrigger>
                      <SelectContent>
                        {COUNTRIES.map((c) => (
                          <SelectItem key={c.code} value={c.code}>
                            <span className="mr-2">{c.flag}</span>
                            {c.name} ({c.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>{t.language}</Label>
                    <Select value={language} onValueChange={(val: Language) => setLanguage(val)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select Language" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="English">English</SelectItem>
                        <SelectItem value="Swahili">Swahili</SelectItem>
                        <SelectItem value="French">French</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
            <Button variant="ghost" size="icon" onClick={handleLogout} className="rounded-full">
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-4 md:p-6">
        <Tabs defaultValue="dashboard" className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <TabsList className="grid w-full grid-cols-2 sm:w-[400px]">
              <TabsTrigger value="dashboard" className="flex items-center gap-2">
                <LayoutDashboard className="h-4 w-4" />
                {t.dashboard}
              </TabsTrigger>
              <TabsTrigger value="transactions" className="flex items-center gap-2">
                <List className="h-4 w-4" />
                {t.transactions}
              </TabsTrigger>
            </TabsList>
            <SMSInput userId={user.uid} language={language} />
          </div>

          <TabsContent value="dashboard" className="space-y-6">
            <Dashboard transactions={transactions} currency={profile?.currency || 'TZS'} language={language} />
          </TabsContent>

          <TabsContent value="transactions" className="space-y-6">
            <TransactionList transactions={transactions} currency={profile?.currency || 'TZS'} language={language} />
          </TabsContent>
        </Tabs>
      </main>

      <Toaster position="top-center" />
    </div>
  );
}
