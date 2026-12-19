let currentOrgId: string | null = null
let currentMemberId: string | null = null

export function setCurrentOrgId(orgId: string | null) {
  currentOrgId = orgId
}

export function getCurrentOrgId(): string | null {
  return currentOrgId
}

export function setCurrentMemberId(memberId: string | null) {
  currentMemberId = memberId
}

export function getCurrentMemberId(): string | null {
  return currentMemberId
}