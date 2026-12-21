import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocation, useNavigate } from "react-router-dom"
import {
  ArrowLeft,
  ArrowRight,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react"
import { useAuth } from "../../context/AuthContext"
import { PATHS } from "../../paths"
import { getMyClientProfile, getMyProfile, sendOtp, verifyOtp } from "../../services/authService"
import { Brand } from "../layout/Brand"
import { Toast } from "../ui/Toast"

export function Auth() {
  const location = useLocation()
  const navigate = useNavigate()
  const { login } = useAuth()
  const verify = location.pathname === PATHS.verify

  const [phone, setPhone] = useState(
    () => location.state?.mobile || sessionStorage.getItem("otp_mobile") || "",
  )
  const [digits, setDigits] = useState(["", "", "", "", "", ""])
  const [error, setError] = useState("")
  const [isSending, setIsSending] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(60)
  const [toast, setToast] = useState(null)
  const inputRefs = useRef([])
  const dismissToast = useCallback(() => setToast(null), [])

  const showOtpSnackbar = useCallback((otp) => {
    const code = String(otp || "").trim()
    if (!/^\d{4,8}$/.test(code)) return
    setToast({
      tone: "success",
      duration: 0,
      message: `Your OTP is ${code}`,
    })
  }, [])

  const enteredOtp = digits.join("")
  const isPhoneValid = phone.length === 10
  const isOtpComplete = useMemo(
    () => digits.every((digit) => digit !== ""),
    [digits],
  )

  useEffect(() => {
    if (!verify) return
    if (!phone) {
      navigate(PATHS.login, { replace: true })
    }
  }, [verify, phone, navigate])

  useEffect(() => {
    if (!verify) return
    const otpFromState = String(location.state?.otp || "").trim()
    const otpFromSession = String(sessionStorage.getItem("otp_code") || "").trim()
    const code = otpFromState || otpFromSession
    if (code) showOtpSnackbar(code)
  }, [verify, location.state?.otp, showOtpSnackbar])

  useEffect(() => {
    if (!verify) return undefined
    setSecondsLeft(60)
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [verify, phone])

  function handlePhoneChange(event) {
    setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))
    setError("")
  }

  function handleOtpChange(value, index) {
    if (!/^\d?$/.test(value)) return
    const next = [...digits]
    next[index] = value
    setDigits(next)
    setError("")
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  function handleOtpKeyDown(event, index) {
    if (event.key !== "Backspace") return
    if (digits[index]) {
      const next = [...digits]
      next[index] = ""
      setDigits(next)
      setError("")
      return
    }
    if (index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  function handleOtpPaste(event) {
    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6)
    if (!pasted) return
    const next = ["", "", "", "", "", ""]
    for (let i = 0; i < 6; i += 1) {
      next[i] = pasted[i] || ""
    }
    setDigits(next)
    setError("")
    inputRefs.current[Math.min(pasted.length, 5)]?.focus()
    event.preventDefault()
  }

  /** Continue on login → POST /auth/send-otp then go to /verify */
  async function handleContinue(event) {
    event.preventDefault()
    if (!isPhoneValid || isSending) return

    try {
      setIsSending(true)
      setError("")
      const result = await sendOtp(phone)
      const otp = String(
        result?.otp || result?.data?.[0]?.otp || "",
      ).trim()
      if (!otp) {
        setError(
          "OTP was not returned by the server. Restart fimora_backend and try again.",
        )
        return
      }
      sessionStorage.setItem("otp_mobile", phone)
      sessionStorage.setItem("otp_code", otp)
      showOtpSnackbar(otp)
      navigate(PATHS.verify, { state: { mobile: phone, otp } })
    } catch (err) {
      setError(err.message || "Failed to send OTP")
    } finally {
      setIsSending(false)
    }
  }

  /** Verify & continue → POST /auth/verify-otp then save token */
  async function handleVerifyOtp(event) {
    event.preventDefault()
    if (!isOtpComplete || isVerifying) return

    try {
      setIsVerifying(true)
      setError("")

      const data = await verifyOtp(phone, enteredOtp)
      const clientProfile = await getMyClientProfile(data.token)
      if (!clientProfile?.has_health_profile) {
        throw new Error(
          "This phone number is not registered.",
        )
      }
      const user = await getMyProfile(data.token)

      localStorage.setItem("token", data.token)
      localStorage.setItem("user", JSON.stringify(user))
      sessionStorage.removeItem("otp_mobile")
      sessionStorage.removeItem("otp_code")
      setToast(null)
      login(user)
      navigate(PATHS.selectPatient, { replace: true })
    } catch (err) {
      setError(err.message || "OTP verification failed")
    } finally {
      setIsVerifying(false)
    }
  }

  async function handleResend() {
    if (secondsLeft > 0 || isResending || !phone) return
    try {
      setIsResending(true)
      setError("")
      const result = await sendOtp(phone)
      const otp = String(
        result?.otp || result?.data?.[0]?.otp || "",
      ).trim()
      if (!otp) {
        setError(
          "OTP was not returned by the server. Restart fimora_backend and try again.",
        )
        return
      }
      sessionStorage.setItem("otp_code", otp)
      showOtpSnackbar(otp)
      setDigits(["", "", "", "", "", ""])
      setSecondsLeft(60)
      inputRefs.current[0]?.focus()
    } catch (err) {
      setError(err.message || "Failed to resend OTP")
    } finally {
      setIsResending(false)
    }
  }

  return (
    <main className="signin">
      <div className="signin__atmosphere" aria-hidden="true">
        <span className="signin__orb signin__orb--a" />
        <span className="signin__orb signin__orb--b" />
        <span className="signin__grid" />
      </div>

      <div className="signin__stage">
        <header className="signin__brand">
          <Brand />
        </header>

        <section className="signin__copy">
          <h1>Fimora</h1>
          <p>
            {verify
              ? "Confirm it’s you with the code we just sent."
              : "Your care network, one secure sign-in away."}
          </p>
        </section>

        <form
          className="signin__form"
          onSubmit={verify ? handleVerifyOtp : handleContinue}
        >
          {verify && (
            <button
              type="button"
              className="signin__back"
              onClick={() => navigate(PATHS.login)}
            >
              <ArrowLeft size={16} />
              Change number
            </button>
          )}

          <div className="signin__step">
            <strong>{verify ? "Enter verification code" : "Sign in with mobile"}</strong>
          </div>

          {verify ? (
            <>
              <p className="signin__hint">
                Code sent to <b>+91 {phone}</b>
              </p>
              <div className="signin__otp" onPaste={handleOtpPaste}>
                {digits.map((digit, index) => (
                  <input
                    key={index}
                    aria-label={`OTP digit ${index + 1}`}
                    value={digit}
                    ref={(element) => {
                      inputRefs.current[index] = element
                    }}
                    maxLength={1}
                    inputMode="numeric"
                    disabled={isVerifying}
                    onChange={(event) =>
                      handleOtpChange(
                        event.target.value.replace(/\D/g, "").slice(-1),
                        index,
                      )
                    }
                    onKeyDown={(event) => handleOtpKeyDown(event, index)}
                  />
                ))}
              </div>
            </>
          ) : (
            <label className="signin__field">
              <span>Mobile number</span>
              <div className="signin__phone">
                <em>+91</em>
                <input
                  value={phone}
                  onChange={handlePhoneChange}
                  placeholder="98765 43210"
                  inputMode="numeric"
                  autoComplete="tel"
                  disabled={isSending}
                />
              </div>
            </label>
          )}

          {error && <p className="signin__error">{error}</p>}

          <button
            type="submit"
            className="signin__submit"
            disabled={
              verify
                ? !isOtpComplete || isVerifying
                : !isPhoneValid || isSending
            }
          >
            <span>
              {verify
                ? isVerifying
                  ? "Verifying..."
                  : "Verify & continue"
                : isSending
                  ? "Sending code..."
                  : "Continue"}
            </span>
            <ArrowRight size={18} />
          </button>

          {verify ? (
            <p className="signin__resend">
              {secondsLeft > 0 ? (
                <>Resend available in <b>{secondsLeft}s</b></>
              ) : (
                <>
                  Didn’t receive it?{" "}
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={isResending}
                  >
                    {isResending ? "Sending..." : "Resend code"}
                  </button>
                </>
              )}
            </p>
          ) : (
            <p className="signin__secure">
              <ShieldCheck size={15} />
              We’ll text a one-time code. No password needed.
            </p>
          )}
        </form>

        <footer className="signin__footer">
          <LockKeyhole size={13} />
          <span>Encrypted connection · Terms & Privacy apply</span>
        </footer>
      </div>

      <Toast toast={toast} onClose={dismissToast} />
    </main>
  )
}
