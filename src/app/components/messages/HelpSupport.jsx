import { useEffect, useState } from "react"
import { usePatient } from "../../context/PatientContext"
import { ensureSupportChatRoom } from "../../services/chatService"
import { PageHeading } from "../ui/PageHeading"
import { ChatThread } from "./ChatThread"

export function HelpSupport() {
  const { patient, isLoadingPatients } = usePatient()
  const [roomId, setRoomId] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false

    const openSupportRoom = async () => {
      if (isLoadingPatients) return
      if (!patient?.id) {
        setRoomId("")
        setError("Select a patient to message Fimora Support.")
        setLoading(false)
        return
      }

      setLoading(true)
      setError("")
      try {
        const room = await ensureSupportChatRoom({ patientId: patient.id })
        if (cancelled) return
        if (!room?.roomId) throw new Error("Support chat did not return a room.")
        setRoomId(room.roomId)
      } catch (err) {
        if (!cancelled) {
          setRoomId("")
          setError(err.message || "Failed to open support chat")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    openSupportRoom()
    return () => {
      cancelled = true
    }
  }, [patient?.id, isLoadingPatients])

  return (
    <div className="help-support">
      <PageHeading
        title="Help & support"
        description="Message Fimora Support about the app or a hospital request. This chat is separate from your care team."
      />
      <div className="chat-shell chat-shell--solo help-support__chat">
        <ChatThread
          roomId={roomId}
          title="Fimora Support"
          subtitle="Support · Private conversation"
          patientId={patient?.id || ""}
          loadingRoom={loading}
          roomError={error}
        />
      </div>
    </div>
  )
}
