import { useEffect, useState } from "react";
import axios from "axios";
import UserForm from "./UserForm";

const API_URL = "http://localhost:5000/api/user";

const User = () => {
  const [users, setUsers] = useState([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    axios
      .get(API_URL)
      .then(({ data }) => setUsers(data))
      .catch((requestError) => {
        setError(
          requestError.response?.data?.message ??
            "Unable to load users. Check that the API server is running."
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const closeForm = () => {
    setEditingUser(null);
    setIsFormOpen(false);
  };

  const handleSave = (formData) => {
    setError("");

    if (editingUser) {
      return axios
        .put(`${API_URL}/${editingUser.id}`, formData)
        .then(({ data }) => {
          const updatedUser = data.Updateduser;

          setUsers((currentUsers) =>
            currentUsers.map((user) =>
              user.id === updatedUser.id ? updatedUser : user
            )
          );

          closeForm();
        })
        .catch((requestError) => {
          setError(
            requestError.response?.data?.message ?? "Unable to save the user."
          );
        });
    }

    return axios
      .post(API_URL, formData)
      .then(({ data }) => {
        setUsers(data);
        closeForm();
      })
      .catch((requestError) => {
        setError(
          requestError.response?.data?.message ?? "Unable to save the user."
        );
      });
  };

  const handleDelete = (user) => {
    if (!window.confirm(`Delete "${user.username}"?`)) return;

    setError("");

    return axios
      .delete(`${API_URL}/${user.id}`)
      .then(({ data }) => {
        setUsers(data.users);

        if (editingUser?.id === user.id) {
          closeForm();
        }
      })
      .catch((requestError) => {
        setError(
          requestError.response?.data?.message ?? "Unable to delete the user."
        );
      });
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-foreground">Users</h1>

        {!isFormOpen && (
          <button
            type="button"
            onClick={() => {
              setEditingUser(null);
              setIsFormOpen(true);
            }}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white transition-colors duration-200 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Add user
          </button>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-danger"
        >
          {error}
        </p>
      )}

      {isFormOpen && (
        <UserForm
          key={editingUser?.id ?? "new"}
          user={editingUser}
          onSubmit={handleSave}
          onCancel={closeForm}
        />
      )}

      {loading ? (
        <p className="text-sm text-muted">Loading users...</p>
      ) : users.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {users.map((user) => (
            <article
              key={user.id}
              className="rounded-xl border border-border bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
            >
              <h2 className="mb-3 text-lg font-semibold text-foreground">
                {user.username}
              </h2>

              <p className="mb-2 text-sm text-muted">
                Email: {user.email}
              </p>

              <p className="mb-5 text-sm text-muted">
                Phone: {user.phonenumber}
              </p>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingUser(user);
                    setIsFormOpen(true);
                  }}
                  className="rounded-lg border border-border px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-slate-50 hover:text-foreground"
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => handleDelete(user)}
                  className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-danger transition-colors hover:bg-red-50"
                >
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        !error && <p className="text-sm text-muted">No users yet.</p>
      )}
    </main>
  );
};

export default User;