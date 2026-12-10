'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/app/_Context/auth-context';
import { useNotice } from "@/app/_Context/notice-context";
import { signOut } from 'firebase/auth';
import { auth } from '@/lib/firebase';
export default function Header() {
	/* ==============================
	* Router 초기 설정.
	================================= */
	const router = useRouter();

	/* ==============================
	* alert 대신 사용.
	================================= */
	const notice = useNotice();

	/* ==============================
	* 로그인 상태보기
	================================= */
	const { user, loading } = useAuth();
	if ( loading ) return <p>로그인 확인 중...</p>;
	if ( user ) {
		console.group( "로그인 정보 in Header" );
		console.log( 'UID:', user.uid );
		console.log( '이메일:', user.email );
		console.log( 'Live:', user.live );
		console.log( 'memberType:', user.memberType );
		console.groupEnd();
	}

	/* ==============================
	* 로그아웃
	================================= */
	const getLogout = async () => {
		try {
			await signOut( auth );
			console.log( '로그아웃 성공' );
			router.push( '/' );
		} catch ( error ) {
			console.error( '로그아웃 오류:', error );
		}
	};

	/* ==============================
	* 로그인 검증중
	================================= */
	if ( loading ) return <p>로그인 확인 중...</p>;

	/* ==============================
	* 마이페이지.
	================================= */
	const runMypage = async () => {
		notice.failed( { header: "준비중입니다.", message: "곧 서비스 하도록 하겠습니다." } );
	}

	return (
		<div id="Header">
			<h1 className="logo">
				<Link href="/">로고</Link>
			</h1>
			<nav className="navi">
				<ul>
					<li><Link href="/Pages/OpenApi/Festival">축제</Link></li>
					<li><Link href="/Pages/OpenApi/Restroom">개방화장실</Link></li>
					<li>
						{user ? (
							<button onClick={getLogout}>로그아웃</button>
						) : (
							<Link href="/Pages/Member/Login">로그인</Link>
						)}
					</li>
					<li>
						{user ? (
							<button onClick={runMypage}>마이페이지</button>
						) : (
							<Link href="/Pages/Member/Join">회원가입</Link>
						)}
					</li>
				</ul>
			</nav>
		</div>
	);
}