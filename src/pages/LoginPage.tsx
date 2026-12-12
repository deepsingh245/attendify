import React, { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Shield, GraduationCap, User, ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { login, resetPassword } from '@/firebase/firebaseUtils';
import { getAuthErrorMessage, LOCAL_STORAGE_KEYS } from '@/constants/constants';
import { dangerToast, successToast } from '@/lib/utils';
import { getDemoAccounts, type DemoAccount } from '@/lib/demo';



type Role = 'admin' | 'teacher' | 'student' | null;

const roleDisplay = {
  admin: { title: 'Admin', desc: 'Manage platform and users', color: 'text-rose-600 dark:text-rose-400', bg: 'bg-rose-50 dark:bg-rose-950/30', border: 'border-rose-200 dark:border-rose-800' },
  teacher: { title: 'Teacher', desc: 'Take attendance and manage classes', color: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/30', border: 'border-indigo-200 dark:border-indigo-800' },
  student: { title: 'Student', desc: 'View your classes and attendance', color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-800' },
};

const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState<Role>(null);
  const [demoAccounts] = useState(getDemoAccounts);
  const [demoSigningIn, setDemoSigningIn] = useState<DemoAccount['role'] | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    setIsVisible(true);
  }, []);

  const resetForm = () => {
    setEmail('');
    setPassword('');
  };

  const handleRoleClick = (role: Role) => {
    setSelectedRole(role);
    resetForm();
  };
  
  const [loading, setLoading] = useState(false);

  // appRoutes signs the user out and fires this when the profile for the chosen role can't be resolved.
  useEffect(() => {
    const handleAuthFailed = () => {
      setLoading(false);
      setDemoSigningIn(null);
    };
    window.addEventListener('attendifyAuthFailed', handleAuthFailed);
    return () => window.removeEventListener('attendifyAuthFailed', handleAuthFailed);
  }, []);
  
  const [sendingReset, setSendingReset] = useState(false);

  const handleForgotPassword = async () => {
    const trimmed = email.trim();
    if (!trimmed) {
      dangerToast('Enter your email address first, then click "Forgot password?".');
      return;
    }
    const genericMessage = 'If an account exists for that email, a password reset link has been sent.';
    setSendingReset(true);
    try {
      await resetPassword(trimmed);
      successToast(genericMessage);
    } catch (err: unknown) {
      const code = err && typeof err === 'object' && 'code' in err ? (err as { code?: string }).code : undefined;
      // Don't reveal whether the account exists.
      if (code === 'auth/user-not-found') {
        successToast(genericMessage);
      } else {
        dangerToast(getAuthErrorMessage(err));
      }
    } finally {
      setSendingReset(false);
    }
  };

  // Stores the chosen role (appRoutes resolves the profile from it), then signs in.
  // AppRoutes redirects once the profile resolves, or fires attendifyAuthFailed.
  const signIn = async (role: Role, signInEmail: string, signInPassword: string) => {
    setLoading(true);
    try {
      if (role) localStorage.setItem(LOCAL_STORAGE_KEYS.ROLE, role);
      window.dispatchEvent(new Event('attendifyRoleChanged'));
      await login(signInEmail, signInPassword);
    } catch (err: unknown) {
      dangerToast(getAuthErrorMessage(err));
      setLoading(false);
      setDemoSigningIn(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      dangerToast('Email and password are required.');
      return;
    }
    void signIn(selectedRole, email, password);
  };

  const handleDemoLogin = (account: DemoAccount) => {
    setDemoSigningIn(account.role);
    void signIn(account.role, account.email, account.password);
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-background transition-colors p-4">
      {/* Dynamic Background Elements */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[70%] h-[70%] rounded-full bg-blue-400/20 dark:bg-blue-600/10 blur-[100px] motion-safe:animate-pulse" />
        <div className="absolute top-[40%] -right-[10%] w-[60%] h-[60%] rounded-full bg-purple-400/20 dark:bg-purple-600/10 blur-[100px] motion-safe:animate-pulse delay-1000" />
        <div className="absolute -bottom-[20%] left-[20%] w-[50%] h-[50%] rounded-full bg-emerald-400/20 dark:bg-emerald-600/10 blur-[100px] motion-safe:animate-pulse delay-2000" />
      </div>

      <div className={`w-full max-w-5xl z-10 transition-all duration-700 ease-out transform ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          
          {/* Left Side - Branding & Info */}
          <div className="hidden lg:flex flex-col space-y-6 text-slate-800 dark:text-slate-100 p-8">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-3 bg-blue-600 rounded-xl shadow-lg shadow-blue-600/20">
                <Sparkles className="w-8 h-8 text-white" />
              </div>
              <h1 className="text-4xl font-bold tracking-tight">Attendify</h1>
            </div>
            <h2 className="text-3xl font-bold leading-tight">
              Smart Attendance <br />
              <span className="text-blue-600 dark:text-blue-400">Management System</span>
            </h2>
            <p className="text-lg text-slate-600 dark:text-slate-400 max-w-md leading-relaxed">
              Streamline your educational institution's workflow with our comprehensive attendance tracking and management solution.
            </p>
            
            <div className="space-y-4 mt-8">
              {[
                "Real-time attendance tracking",
                "Comprehensive student analytics",
                "Secure role-based access",
                "Automated reporting system"
              ].map((feature, i) => (
                <div key={i} className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <span>{feature}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Side - Login Card */}
          <div className="flex items-center justify-center">
            <Card className="w-full max-w-md border-0 shadow-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl ring-1 ring-slate-200 dark:ring-slate-800">
              {!selectedRole ? (
                <div className="p-6 sm:p-8 animate-in fade-in slide-in-from-right-4 duration-500">
                  <div className="text-center mb-8">
                    <div className="lg:hidden flex justify-center mb-4">
                      <div className="p-2 bg-blue-600 rounded-lg shadow-lg shadow-blue-600/20">
                        <Sparkles className="w-6 h-6 text-white" />
                      </div>
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                      Welcome Back
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                      Please select your role to continue
                    </p>
                  </div>

                  <div className="space-y-3">
                    {(
                      [
                        { key: "admin", icon: Shield },
                        { key: "teacher", icon: GraduationCap },
                        { key: "student", icon: User },
                      ] as {
                        key: Exclude<Role, null>;
                        icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
                      }[]
                    ).map(({ key, icon: Icon }) => {
                      const style = roleDisplay[key];
                      return (
                        <button
                          type="button"
                          key={key}
                          aria-label={`${style.title}: ${style.desc}`}
                          className={`group relative flex w-full items-center p-4 rounded-xl border text-left transition-all duration-300 cursor-pointer hover:shadow-md ${style.bg} ${style.border} hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`}
                          onClick={() => handleRoleClick(key)}
                        >
                          <div className={`p-3 rounded-lg bg-white dark:bg-slate-900 shadow-sm mr-4 group-hover:shadow transition-shadow`}>
                            <Icon aria-hidden="true" className={`w-6 h-6 ${style.color}`} />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold text-slate-900 dark:text-slate-100">{style.title}</h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{style.desc}</p>
                          </div>
                          <div aria-hidden="true" className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity absolute right-4 flex h-8 w-8 items-center justify-center rounded-full">
                            <ArrowLeft className="w-4 h-4 rotate-180" />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {demoAccounts.length > 0 && (
                    <div className="mt-8">
                      <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                        <span>Just looking? Try a read-only demo</span>
                        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                      </div>
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {demoAccounts.map((account) => (
                          <Button
                            key={account.role}
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={loading}
                            aria-label={`Try the demo as ${roleDisplay[account.role].title}`}
                            onClick={() => handleDemoLogin(account)}
                          >
                            {demoSigningIn === account.role ? 'Signing in...' : `Demo ${roleDisplay[account.role].title}`}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-6 sm:p-8 animate-in fade-in slide-in-from-right-8 duration-500">
                  <div className="mb-6">
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      className="pl-0 hover:bg-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors mb-2"
                      onClick={() => setSelectedRole(null)}
                    >
                      <ArrowLeft className="w-4 h-4 mr-2" />
                      Back to roles
                    </Button>
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${roleDisplay[selectedRole].bg} border ${roleDisplay[selectedRole].border}`}>
                        {selectedRole === 'admin' && <Shield className={`w-6 h-6 ${roleDisplay[selectedRole].color}`} />}
                        {selectedRole === 'teacher' && <GraduationCap className={`w-6 h-6 ${roleDisplay[selectedRole].color}`} />}
                        {selectedRole === 'student' && <User className={`w-6 h-6 ${roleDisplay[selectedRole].color}`} />}
                      </div>
                      <div>
                        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                          {roleDisplay[selectedRole].title} Login
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Enter your credentials to access your account
                        </p>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-5">
                    <FieldGroup className="space-y-4">
                      <Field>
                        <FieldLabel htmlFor="email" className="text-sm font-medium text-slate-700 dark:text-slate-300">Email Address</FieldLabel>
                        <Input
                          id="email"
                          type="email"
                          placeholder="name@example.com"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="h-11 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-blue-500/20 transition-all"
                        />
                      </Field>
                      <Field>
                        <div className="flex items-center justify-between mb-1.5">
                          <FieldLabel htmlFor="password" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                            Password
                          </FieldLabel>
                          <button
                            type="button"
                            onClick={handleForgotPassword}
                            disabled={sendingReset}
                            className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                          >
                            {sendingReset ? 'Sending...' : 'Forgot password?'}
                          </button>
                        </div>
                        <Input 
                          id="password" 
                          type="password" 
                          required 
                          value={password} 
                          onChange={(e) => setPassword(e.target.value)} 
                          className="h-11 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 focus:ring-2 focus:ring-blue-500/20 transition-all"
                          placeholder="••••••••"
                        />
                      </Field>
                    </FieldGroup>

                    <Button 
                      type="submit" 
                      className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                      disabled={loading}
                    >
                      {loading ? (
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          <span>Signing in...</span>
                        </div>
                      ) : 'Sign In'}
                    </Button>
                  </form>
                </div>
              )}
            </Card>
            
            <p className="lg:hidden text-center text-xs text-slate-400 mt-8 absolute bottom-4">
              &copy; 2025 Attendify. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;