import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { getApiErrorMessage } from '@/services/api-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'

const schema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})
type FormValues = z.infer<typeof schema>

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  const onSubmit = async (values: FormValues) => {
    setError(null)
    try {
      await login(values)
      toast.success('Welcome back.')
      navigate('/', { replace: true })
    } catch (e) {
      setError(getApiErrorMessage(e, 'Unable to sign in.'))
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="grid min-h-screen lg:grid-cols-2">
        <div className="hidden border-r bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-primary/15 via-background to-background lg:flex lg:flex-col lg:justify-between lg:p-10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl shadow-sm">
              <img src="/assets/branding/app-logo.png" alt="Enterprise Knowledge Copilot logo" className="h-10 w-10 rounded-xl object-contain" />
            </div>
            <div>
              <p className="text-sm font-semibold">Enterprise Knowledge Copilot</p>
              <p className="text-xs text-muted-foreground">Secure organizational intelligence</p>
            </div>
          </div>
          <div className="max-w-lg">
            <p className="text-sm font-medium text-primary">Enterprise knowledge, intelligently connected</p>
            <h2 className="mt-4 text-4xl font-semibold tracking-tight text-foreground">
              Turn your organization's documents into trusted, actionable answers.
            </h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Search, analyze, and collaborate across project knowledge with grounded AI responses, source transparency, and enterprise-grade access controls.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-4 text-sm">
              {[
                ['Grounded answers', 'Responses backed by your project documents.'],
                ['Project workspaces', 'Organize knowledge, members, and conversations.'],
                ['Structured outputs', 'Generate summaries, reports, and test scenarios.'],
                ['Secure access', 'Role-aware access with authenticated workflows.'],
              ].map(([title, desc]) => (
                <div key={title} className="rounded-xl border bg-card/50 p-4 backdrop-blur">
                  <p className="font-medium text-foreground">{title}</p>
                  <p className="mt-1 text-muted-foreground">{desc}</p>
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">© 2026 Enterprise Knowledge Copilot</p>
        </div>

        <div className="flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-md">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl">
                <img src="/assets/branding/app-logo.png" alt="Enterprise Knowledge Copilot logo" className="h-10 w-10 rounded-xl object-contain" />
              </div>
              <div>
                <p className="text-sm font-semibold">Enterprise Knowledge Copilot</p>
                <p className="text-xs text-muted-foreground">Secure organizational intelligence</p>
              </div>
            </div>

            <Card className="border-border/70 shadow-sm">
              <CardHeader className="space-y-1">
                <CardTitle className="text-2xl">Sign in</CardTitle>
                <CardDescription>Access your enterprise knowledge workspace.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  {error ? (
                    <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                      {error}
                    </div>
                  ) : null}
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" type="email" autoComplete="email" placeholder="you@company.com" {...register('email')} />
                    {errors.email ? <p className="text-xs text-destructive">{errors.email.message}</p> : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <Input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" {...register('password')} />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errors.password ? <p className="text-xs text-destructive">{errors.password.message}</p> : null}
                  </div>
                  <Button type="submit" className="w-full" disabled={isSubmitting}>
                    {isSubmitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Signing in...</> : 'Sign in'}
                  </Button>
                </form>
                <p className="mt-6 text-center text-sm text-muted-foreground">
                  Don&apos;t have an account?{' '}
                  <Link to="/register" className="font-medium text-primary hover:underline">Create one</Link>
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
