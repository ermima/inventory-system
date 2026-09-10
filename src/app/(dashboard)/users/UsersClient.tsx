// src/app/(dashboard)/users/UsersClient.tsx
'use client'

import { useState } from 'react'
import { UserRole } from '@/types/database'
import { Trash2, UserPlus, Shield } from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'
import { updateUserRole, deleteUser, createUser } from './actions'

interface AppUser {
  id: string;
  email: string;
  created_at: string;
  role: UserRole;
}

export default function UsersClient({ initialUsers }: { initialUsers: AppUser[] }) {
  const [users, setUsers] = useState<AppUser[]>(initialUsers)
  
  // Create User Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Delete Modal States
  const [userToDelete, setUserToDelete] = useState<string | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [loadingId, setLoadingId] = useState<string | null>(null)

  async function handleAddUser(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setIsSubmitting(true)
    setError('')
    
    const formData = new FormData(e.currentTarget)
    const result = await createUser(formData)
    
    if (result.error) {
      setError(result.error)
      setIsSubmitting(false)
    } else {
      setIsAddModalOpen(false)
      setIsSubmitting(false)
      window.location.reload() // hard reload to sync data cleanly
    }
  }

  async function handleRoleChange(userId: string, newRole: UserRole) {
    setLoadingId(userId)
    const result = await updateUserRole(userId, newRole)
    if (result.error) alert(`Failed to update role: ${result.error}`)
    else setUsers(users.map(u => u.id === userId ? { ...u, role: newRole } : u))
    setLoadingId(null)
  }

  async function confirmDeleteUser() {
    if (!userToDelete) return
    setIsDeleting(true)
    const result = await deleteUser(userToDelete)
    if (result.error) alert(`Failed to delete user: ${result.error}`)
    else setUsers(users.filter(u => u.id !== userToDelete))
    
    setIsDeleting(false)
    setIsDeleteModalOpen(false)
    setUserToDelete(null)
  }

  return (
    <div className="space-y-6">
      <ConfirmModal 
        isOpen={isDeleteModalOpen}
        title="Delete User Account"
        message="Are you sure you want to permanently delete this user? They will lose access immediately."
        confirmText="Yes, Delete User"
        type="danger"
        isLoading={isDeleting}
        onConfirm={confirmDeleteUser}
        onCancel={() => { setIsDeleteModalOpen(false); setUserToDelete(null); }}
      />

      <div className="flex justify-end bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <button onClick={() => setIsAddModalOpen(true)} className="bg-brand hover:bg-brand-hover text-white px-5 py-2.5 rounded-lg font-medium transition-colors shadow-sm flex items-center">
          <UserPlus className="h-5 w-5 mr-2" /> Add New User
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
            <thead className="bg-gray-50 text-gray-900 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 font-semibold">User Email</th>
                <th className="px-6 py-4 font-semibold">Joined Date</th>
                <th className="px-6 py-4 font-semibold">Assigned Role</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.length === 0 ? (
                <tr><td colSpan={4} className="px-6 py-12 text-center text-gray-500">No users found.</td></tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-900 flex items-center">
                      <div className="w-8 h-8 rounded-full bg-brand-light text-brand flex items-center justify-center font-bold mr-3">
                        {u.email.charAt(0).toUpperCase()}
                      </div>
                      {u.email}
                    </td>
                    <td className="px-6 py-4 text-gray-500">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        value={u.role}
                        disabled={loadingId === u.id}
                        onChange={(e) => handleRoleChange(u.id, e.target.value as UserRole)}
                        className={`font-semibold text-xs px-3 py-1.5 rounded-lg border outline-none cursor-pointer transition-colors ${
                          u.role === 'ADMIN' ? 'bg-purple-50 text-purple-700 border-purple-200' 
                          : u.role === 'MANAGER' ? 'bg-blue-50 text-blue-700 border-blue-200'
                          : 'bg-gray-100 text-gray-700 border-gray-200'
                        }`}
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="MANAGER">MANAGER</option>
                        <option value="SELLS">SELLS</option>
                      </select>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => { setUserToDelete(u.id); setIsDeleteModalOpen(true); }} className="text-gray-400 hover:text-red-600 transition-colors p-2 rounded-lg hover:bg-red-50" title="Delete User">
                        <Trash2 className="h-4 w-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-gray-900 flex items-center">
                <Shield className="w-5 h-5 mr-2 text-brand" /> Create Staff Account
              </h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 text-2xl">&times;</button>
            </div>
            <form onSubmit={handleAddUser} className="p-6 space-y-4">
              {error && <div className="p-3 bg-red-50 text-red-500 text-sm rounded-lg">{error}</div>}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                <input required name="email" type="email" placeholder="staff@example.com" className="w-full p-2.5 border rounded-lg outline-none focus:ring-brand focus:border-brand" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Temporary Password</label>
                <input required name="password" type="password" placeholder="At least 6 characters" minLength={6} className="w-full p-2.5 border rounded-lg outline-none focus:ring-brand focus:border-brand" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Assign Role</label>
                <select name="role" className="w-full p-2.5 border rounded-lg outline-none focus:ring-brand focus:border-brand bg-white">
                  <option value="SELLS">Sales (SELLS)</option>
                  <option value="MANAGER">MANAGER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t">
                <button type="button" onClick={() => setIsAddModalOpen(false)} className="px-4 py-2 text-gray-700">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-brand text-white rounded-lg font-medium">{isSubmitting ? 'Creating...' : 'Create Account'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}