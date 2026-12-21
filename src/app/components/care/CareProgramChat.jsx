import { useEffect, useState } from "react"
import { usePatient } from "../../context/PatientContext"
import { ensureChatRoom } from "../../services/chatService"
import { ChatThread } from "../messages/ChatThread"

export function CareProgramChat({ program }) {
  const { patient } = usePatient()
  const [roomId, setRoomId] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const careProgramId = String(program?.id || program?.programId || "").trim()
  const patientId = program?.patientId || patient?.id || ""

  useEffect(() => {
    let cancelled = false

    const openCareRoom = async () => {
      if (!careProgramId) {
        setRoomId("")
        setError("This care procedure has no chat yet.")
        setLoading(false)
        return
      }

      setLoading(true)
      setError("")
      try {
        const room = await ensureChatRoom({
          careProgramId,
          patientId: patientId || undefined,
        })
        if (cancelled) return
        if (!room?.roomId) throw new Error("Care chat did not return a room.")
        setRoomId(room.roomId)
      } catch (err) {
        if (!cancelled) {
          setRoomId("")
          setError(err.message || "Failed to open the care procedure chat")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    openCareRoom()
    return () => {
      cancelled = true
    }
  }, [careProgramId, patientId])

  return (
    <section id="care-chat" className="care-chat care-chat--tab">
      <div className="daily-plan__heading">
        <div>
          <span className="eyebrow-label">Messages</span>
          <h2>Message your care team</h2>
          <p>Questions about this program stay in this care-program chat.</p>
        </div>
      </div>
      <div className="chat-shell chat-shell--solo">
        <ChatThread
          roomId={roomId}
          title={program?.title || "Care team"}
          subtitle="Care program · Private conversation"
          careProgramId={careProgramId}
          patientId={patientId}
          loadingRoom={loading}
          roomError={error}
        />
      </div>
    </section>
  )
}
