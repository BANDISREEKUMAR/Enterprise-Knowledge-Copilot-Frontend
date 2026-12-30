import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { BookOpen, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { getApiErrorMessage, getValidationErrors } from '@/services/api-client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'

const schema = z.object({
  fullName: z.string().min(1, 'Full name is required').max(150, 'Full name must be at most 150 characters'),
  email: z.string().min(1, 'Email is required').email('Enter a valid email address').max(255, 'Email must be at most 255 characters'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72, 'Password must be at most 72 characters'),
  confirmPassword: z.string().min(1, 'Please confirm your password'),
  department: z.string().max(100, 'Department must be at most 100 characters').optional().or(z.literal('')),
  designation: z.string().max(100, 'Designation must be at most 100 characters').optional().or(z.literal('')),
}).refine((v) => v.password === v.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] })

type FormValues = z.infer<typeof schema>

export function RegisterPage() {
  const { register: registerUser } = useAuth()
  const navigate = useNavigate()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '', department: '', designation: '' },
  })

  const onSubmit = async (values: FormValues) => {
    setError(null)
    try {
      await registerUser({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
        department: values.department?.trim() || undefined,
        designation: values.designation?.trim() || undefined,
      })
      toast.success('Account created. Please sign in.')
      navigate('/login', { replace: true })
    } catch (e) {
      const validation = getValidationErrors(e)
      let mapped = false
      for (const [field, message] of Object.entries(validation)) {
        if (field in values) {
          setFieldError(field as keyof FormValues, { type: 'server', message })
          mapped = true
        }
      }
      setError(mapped ? 'Please correct the highlighted fields.' : getApiErrorMessage(e, 'Unable to create account.'))
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="grid min-h-screen lg:grid-cols-2">
        <div className="hidden border-r bg-[radial-gradient(ellipse_at_top_left,_var(--tw-gradient-stops))] from-primary/15 via-background to-background lg:flex lg:flex-col lg:justify-between lg:p-10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold">Enterprise Knowledge Copilot</p>
              <p className="text-xs text-muted-foreground">Secure organizational intelligence</p>
            </div>
          </div>
          <div className="max-w-lg">
            <h2 className="text-4xl font-semibold tracking-tight text-foreground">Create your workspace account</h2>
            <p className="mt-4 text-base leading-7 text-muted-foreground">
              Join your organization’s knowledge platform to access project documents, collaborate with teams, and get grounded AI-powered insights.
            </p>
          </div>
          <p className="text-xs text-muted-foreground">Use a strong password. Your account access is managed by your organization.</p>
        </div>

        <div className="flex items-center justify-center p-6 sm:p-10">
          <div className="w-full max-w-lg">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">Enterprise Knowledge Copilot</p>
                <p className="text-xs text-muted-foreground">Create account</p>
              </div>
            </div>

            <Card className="border-border/70 shadow-sm">
              <CardHeader className="space-y-1">
                <CardTitle className="text-2xl">Create account</CardTitle>
                <CardDescription>Register to access your organization’s knowledge workspace.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  {error ? <div className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</div> : null}

                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full name</Label>
                    <Input id="fullName" placeholder="John Smith" autoComplete="name" {...register('fullName')} />
                    {errors.fullName ? <p className="text-xs text-destructive">{errors.fullName.message}</p> : null}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Work email</Label>
                    <Input id="email" type="email" placeholder="john@company.com" autoComplete="email" {...register('email')} />
                    {errors.email ? <p className="text-xs text-destructive">{errors.email.message}</p> : null}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="department">Department <span className="text-muted-foreground font-normal">(optional)</span></Label>
                      <Input id="department" placeholder="Engineering" {...register('department')} />
                      {errors.department ? <p className="text-xs text-destructive">{errors.department.message}</p> : null}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="designation">Designation <span className="text-muted-foreground font-normal">(optional)</span></Label>
                      <Input id="designation" placeholder="Software Engineer" {...register('designation')} />
                      {errors.designation ? <p className="text-xs text-destructive">{errors.designation.message}</p> : null}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <Input id="password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Minimum 8 characters" {...register('password')} />
                      <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errors.password ? <p className="text-xs text-destructive">{errors.password.message}</p> : null}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm password</Label>
                    <div className="relative">
                      <Input id="confirmPassword" type={showConfirm ? 'text' : 'password'} autoComplete="new-password" placeholder="Re-enter your password" {...register('confirmPassword')} />
                      <button type="button" onClick={() => setShowConfirm((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={showConfirm ? 'Hide password' : 'Show password'}>
                        {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errors.confirmPassword ? <p className="text-xs text-destructive">{errors.confirmPassword.message}</p> : null}
                  </div>

                  <Button type="submit" className="w-full" disabled={isSubmitting}>
                    {isSubmitting ? <><Loader2 className="h-4 w-4 animate-spin" /> Creating account...</> : 'Create account'}
                  </Button>
                </form>
                <p className="mt-6 text-center text-sm text-muted-foreground">
                  Already have an account? <Link to="/login" className="font-medium text-primary hover:underline">Sign in</Link>
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
