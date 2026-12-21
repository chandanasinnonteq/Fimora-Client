export function getCareActivities(program) {
  if (program.id === "cardiac-recovery") {
    return [
      {
        id: "vitals",
        title: "Cardiac vital check",
        time: "08:00 AM – 08:20 AM",
        clinician: "Dr. Anjali Menon",
        team: "Nurse Liza",
        instructions:
          "Rest for five minutes before the reading. Avoid caffeine and strenuous activity for 30 minutes beforehand.",
        medicines: [],
        parameters: [
          { label: "Blood pressure", value: "118/76 mmHg" },
          { label: "Resting pulse", value: "72 bpm" },
        ],
        note: "Readings are within your target range.",
      },
      {
        id: "walking",
        title: "Guided walking session",
        time: "09:00 AM – 09:30 AM",
        clinician: "Dr. Anjali Menon",
        team: "Physiotherapist Rahul",
        instructions:
          "Walk at a comfortable pace and use the perceived-exertion scale. Stop and notify your therapist if you feel chest discomfort or dizziness.",
        medicines: [],
        parameters: [
          { label: "Target heart rate", value: "90–105 bpm" },
          { label: "Duration", value: "30 minutes" },
        ],
        note: "Keep water nearby and wear supportive footwear.",
      },
      {
        id: "breathing",
        title: "Breathing exercises",
        time: "11:30 AM – 11:45 AM",
        clinician: "Dr. Anjali Menon",
        team: "Respiratory therapist Maya",
        instructions:
          "Complete three sets of diaphragmatic breathing while seated upright. Rest for one minute between sets.",
        medicines: [],
        parameters: [{ label: "Sets", value: "3 × 10 breaths" }],
        note: "Use the guided audio in your program resources.",
      },
      {
        id: "medication",
        title: "Medication review",
        time: "04:00 PM – 04:20 PM",
        clinician: "Dr. Anjali Menon",
        team: "Clinical pharmacist Neha",
        instructions:
          "Keep your current medication packs nearby and report any missed doses or new symptoms.",
        medicines: [
          {
            name: "Aspirin",
            dose: "75 mg · Oral · Once daily",
            guidance: "Take after food",
          },
          {
            name: "Atorvastatin",
            dose: "10 mg · Oral · Once daily",
            guidance: "Take in the evening",
          },
        ],
        parameters: [],
        note: "Do not stop any prescribed medicine without speaking to your doctor.",
      },
    ]
  }

  if (program.id === "metabolic-reset") {
    return [
      {
        id: "assessment",
        title: "Health assessment",
        time: "09:00 AM – 09:30 AM",
        clinician: "Dr. Arun Dev",
        team: "Coordinator Neha P.",
        instructions:
          "Complete your lifestyle questionnaire and have your recent reports ready for review.",
        medicines: [],
        parameters: [
          { label: "Weight", value: "To be recorded" },
          { label: "Waist circumference", value: "To be recorded" },
        ],
        note: "This baseline helps your team personalize the program.",
      },
      {
        id: "nutrition",
        title: "Nutrition consultation",
        time: "10:30 AM – 11:15 AM",
        clinician: "Dr. Arun Dev",
        team: "Dietitian Kavya",
        instructions:
          "Bring a three-day food diary. Your dietitian will help define practical meal goals based on your routine.",
        medicines: [],
        parameters: [{ label: "Daily water goal", value: "2.2 litres" }],
        note: "No restrictive diet changes are required before this session.",
      },
      {
        id: "movement",
        title: "Movement screening",
        time: "02:00 PM – 02:30 PM",
        clinician: "Dr. Arun Dev",
        team: "Physiotherapist Joel",
        instructions:
          "Wear comfortable clothing and supportive shoes. The assessment includes gentle mobility movements.",
        medicines: [],
        parameters: [{ label: "Activity goal", value: "To be personalized" }],
        note: "Tell your therapist about any pain before beginning.",
      },
      {
        id: "orientation",
        title: "Program orientation",
        time: "04:00 PM – 04:20 PM",
        clinician: "Dr. Arun Dev",
        team: "Coordinator Neha P.",
        instructions:
          "Review your schedule, daily check-ins, and ways to contact your care team.",
        medicines: [],
        parameters: [],
        note: "You can invite a family member to join this video session.",
      },
    ]
  }

  if (program.id === "post-treatment") {
    return [
      {
        id: "symptoms",
        title: "Symptom check-in",
        time: "08:30 AM – 08:45 AM",
        clinician: "Dr. Nikhil Rao",
        team: "Coordinator Asha B.",
        instructions:
          "Record pain, temperature, appetite, and sleep quality in your recovery tracker.",
        medicines: [],
        parameters: [
          { label: "Temperature", value: "98.4 °F" },
          { label: "Pain score", value: "2 of 10" },
        ],
        note: "No warning symptoms were reported.",
      },
      {
        id: "mobility",
        title: "Gentle mobility",
        time: "10:00 AM – 10:20 AM",
        clinician: "Dr. Nikhil Rao",
        team: "Physiotherapist Joseph",
        instructions:
          "Complete the demonstrated movements slowly. Do not continue through sharp or increasing pain.",
        medicines: [],
        parameters: [{ label: "Duration", value: "20 minutes" }],
        note: "Mobility goals were completed comfortably.",
      },
      {
        id: "medicine",
        title: "Post-treatment medicines",
        time: "01:00 PM – 01:10 PM",
        clinician: "Dr. Nikhil Rao",
        team: "Nurse Anita",
        instructions:
          "Take medicines exactly as prescribed and record the dose in your tracker.",
        medicines: [
          {
            name: "Paracetamol",
            dose: "500 mg · Oral · As needed",
            guidance: "Take after food",
          },
          {
            name: "Pantoprazole",
            dose: "40 mg · Oral · Once daily",
            guidance: "Take before breakfast",
          },
        ],
        parameters: [],
        note: "Contact your care team before taking any additional pain medicine.",
      },
      {
        id: "review",
        title: "Recovery review",
        time: "05:00 PM – 05:30 PM",
        clinician: "Dr. Nikhil Rao",
        team: "Coordinator Asha B.",
        instructions:
          "Discuss your recovery progress, medication tolerance, and return-to-activity plan.",
        medicines: [],
        parameters: [{ label: "Recovery status", value: "On track" }],
        note: "All program goals were achieved.",
      },
    ]
  }

  return [
    {
      id: "consultation",
      title: "Doctor consultation",
      time: "09:00 AM – 09:30 AM",
      clinician: "Dr. Priya Nair",
      team: "Coordinator Sarah K.",
      instructions:
        "Share how you slept, your energy level, and any discomfort since the previous day.",
      medicines: [],
      parameters: [
        { label: "Energy score", value: "7 of 10" },
        { label: "Sleep", value: "7 hr 20 min" },
      ],
      note: "Continue the current care plan.",
    },
    {
      id: "therapy",
      title: "Uzhichil therapy",
      time: "10:30 AM – 11:15 AM",
      clinician: "Dr. Priya Nair",
      team: "Therapist Ramya",
      instructions:
        "Have a light breakfast at least one hour before therapy. Wear comfortable clothing and arrive ten minutes early.",
      medicines: [],
      parameters: [{ label: "Session duration", value: "45 minutes" }],
      note: "Hydrate well after your session and rest for 20 minutes.",
    },
    {
      id: "medicine",
      title: "Take medication",
      time: "12:30 PM",
      clinician: "Dr. Priya Nair",
      team: "Nurse Anita",
      instructions:
        "Take the prescribed tablet after lunch with a full glass of water.",
      medicines: [
        {
          name: "Ashwagandha",
          dose: "1 tablet · Oral · Once daily",
          guidance: "Take after food",
        },
      ],
      parameters: [],
      note: "Let your care team know if you notice any discomfort.",
    },
    {
      id: "vitals",
      title: "Vital check",
      time: "04:00 PM – 04:15 PM",
      clinician: "Dr. Priya Nair",
      team: "Nurse Anita",
      instructions:
        "Sit comfortably for five minutes before your readings are taken.",
      medicines: [],
      parameters: [
        { label: "Blood pressure", value: "116/74 mmHg" },
        { label: "Pulse", value: "70 bpm" },
      ],
      note: "Your readings remain within the expected range.",
    },
  ]
}
