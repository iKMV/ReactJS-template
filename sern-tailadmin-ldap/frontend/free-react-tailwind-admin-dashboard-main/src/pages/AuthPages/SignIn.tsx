import PageMeta from "../../components/common/PageMeta";
import AuthLayout from "./AuthPageLayout";
import SignInForm from "../../components/auth/SignInForm";

export default function SignIn() {
  return (
    <>
      <PageMeta
        title="RND Portal"
        description="RND Portal Login"
      />
      <AuthLayout>
        <SignInForm />
      </AuthLayout>
    </>
  );
}
