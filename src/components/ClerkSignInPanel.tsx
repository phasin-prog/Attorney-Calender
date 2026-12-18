import { SignIn } from '@clerk/clerk-react'

/** ฝังหน้าล็อกอินของ Clerk ในหน้าต่างของเรา (โหลดเฉพาะเมื่อผู้ใช้เลือกวิธี Clerk) */
export default function ClerkSignInPanel() {
  return (
    <div className="flex w-full justify-center overflow-hidden rounded-[16px]">
      <SignIn
        routing="hash"
        appearance={{
          variables: {
            colorPrimary: '#14559A',
            borderRadius: '12px',
            fontFamily: 'inherit',
          },
          elements: {
            rootBox: 'w-full',
            cardBox: 'w-full shadow-none border-0',
            card: 'w-full shadow-none border-0 p-0 bg-transparent',
            headerTitle: 'hidden',
            headerSubtitle: 'hidden',
            socialButtonsBlockButton: 'rounded-[12px]',
            formButtonPrimary: 'rounded-[12px] bg-[#14559A]',
          },
        }}
      />
    </div>
  )
}
