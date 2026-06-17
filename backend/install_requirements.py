import subprocess
import sys


def install_requirements():
    requirements_file = "requirements.txt"
    try:
        subprocess.check_call(
            [sys.executable, "-m", "pip", "install", "-r", requirements_file]
        )
        print("依赖安装成功！")
    except subprocess.CalledProcessError as e:
        print(f"安装失败: {e}")
        print("尝试使用UTF-8编码重新安装...")
        try:
            # 尝试指定编码为utf-8
            with open(requirements_file, "r", encoding="utf-8") as f:
                requirements = f.read()
            # 将requirements写入临时文件
            with open("temp_requirements.txt", "w", encoding="utf-8") as f:
                f.write(requirements)
            subprocess.check_call(
                [sys.executable, "-m", "pip", "install", "-r", "temp_requirements.txt"]
            )
            print("使用UTF-8编码成功安装依赖！")
        except Exception as e:
            print(f"仍然失败: {e}")
            print("请手动检查requirements.txt文件的编码，确保是UTF-8格式")


if __name__ == "__main__":
    install_requirements()
